import type { AssistantResult, Project, Requirement } from '../../../shared/domain/types';
import { getNextRequirement } from './requirements';
import { applyUpdate, deterministicExtract } from './extraction';
import { KnowledgeRepository } from '../../infrastructure/knowledge/knowledge-repository';
import { GroqExtractor } from '../../infrastructure/ai/groq-extractor';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging/logger';

export class OnboardingAssistant {
  constructor(private readonly knowledge: KnowledgeRepository, private readonly groq: GroqExtractor) {}

  async process(project: Project, message: string): Promise<AssistantResult> {
    const conversationalQuestion = this.isConversationalQuestion(message);
    const optionalDecline = this.isOptionalDecline(message);
    const directAnswer = this.answerQuestion(project, message);
    const facts = conversationalQuestion ? [] : deterministicExtract(project, message);
    let provider = 'local-parser';
    let model: string | null = null;
    try {
      const extraction = conversationalQuestion ? null : await this.groq.extract(project, message, this.knowledge.search(`${message} ${JSON.stringify(project.configuration)}`));
      if (extraction) {
        for (const update of extraction.updates) applyUpdate(project, update);
        facts.push(...deterministicExtract(project, message));
        provider = 'groq';
        model = env.groqChatModel;
      }
    } catch (error) {
      logger.warn('groq_fallback', { message: error instanceof Error ? error.message : 'unknown' });
    }
    this.updateMemory(project);
    const uniqueFacts = [...new Set(facts)];
    const nextQuestion = getNextRequirement(project);
    project.memory.lastRequirement = nextQuestion.key;
    const reply = directAnswer || this.responseFor(project, uniqueFacts, nextQuestion, { optionalDecline, repeated: this.repeatsLastQuestion(project, nextQuestion) });
    project.memory.answered = [...new Set([...project.memory.answered, ...uniqueFacts])].slice(-30);
    return { reply, provider, model, facts: uniqueFacts, nextQuestion };
  }

  private updateMemory(project: Project) {
    const c = project.configuration;
    project.memory.facts = { contact: project.contact, property: c.property, roomTypes: c.roomTypes, policies: c.policies, pricing: c.pricing, facilities: c.facilities };
    project.memory.summary = `${c.property.name || 'This property'} in ${c.property.city || 'an unspecified location'} has ${c.property.totalRooms || 'an unknown number of'} rooms and ${c.roomTypes.length} room categories.`;
  }

  private isConversationalQuestion(message: string) {
    const text = message.trim();
    return /\?/.test(text) || /^(what|which|where|when|who|how|can you|could you|do you|does (the|this|it)|is (my|the|there)|are (my|the|there)|have you)\b/i.test(text);
  }

  private isOptionalDecline(message: string) {
    return /^(no|none|nothing|nothing else|no more|not really|that'?s all|all done)\b|don'?t have anything(?: else)?|do not have anything(?: else)?|nothing to add|no other (?:facilit|detail|service)/i.test(message.trim());
  }

  private repeatsLastQuestion(project: Project, next: Requirement) {
    const previous = [...project.messages].reverse().find(item => item.role === 'assistant');
    return Boolean(previous && project.memory.lastRequirement === next.key && (previous.text.includes(next.label) || (next.example && previous.text.includes(next.example))));
  }

  private answerQuestion(project: Project, message: string): string | null {
    if (!this.isConversationalQuestion(message)) return null;
    const text = message.toLowerCase();
    const c = project.configuration;
    if (/contact|phone|mobile|telephone|whatsapp/.test(text) && /number|detail|info|have|saved|know/.test(text)) return project.contact.phone ? `Yes. The contact number saved for this workspace is ${project.contact.phone}.` : `I don’t have a contact number saved for this workspace. I only have ${project.contact.email} as the contact detail. If you want to add a phone number, send “Contact number: +91 …”.`;
    if (/e-?mail|mail address/.test(text)) return project.contact.email ? `The saved hotel contact email is ${project.contact.email}.` : 'I do not have an email address saved for this workspace.';
    if (/property name|hotel name|what property|which property/.test(text)) return c.property.name ? `The property saved in this workspace is ${c.property.name}.` : 'The property name has not been recorded yet.';
    if (/location|city|where.*property|where.*hotel/.test(text)) return c.property.city ? `The saved property location is ${c.property.city}.` : 'The property location has not been recorded yet.';
    if (/how many.*rooms|total rooms|room count|rooms.*total/.test(text)) return c.property.totalRooms ? `The workspace currently records ${c.property.totalRooms} total rooms.` : 'The total room count has not been recorded yet.';
    if (/room categor|room type|types of rooms|which rooms/.test(text)) return c.roomTypes.length ? `The recorded room categories are ${c.roomTypes.map(room => `${room.name} (${room.quantity})`).join(', ')}.` : 'No room categories have been recorded yet.';
    if (/check.?in|check.?out|checkout|timing|time/.test(text)) return c.policies.checkIn && c.policies.checkOut ? `The recorded timings are check-in at ${c.policies.checkIn} and checkout at ${c.policies.checkOut}.` : 'The check-in and checkout times are not fully recorded yet.';
    if (/rate|price|tariff|cost|nightly/.test(text)) return c.pricing.defaultNightly ? `The recorded default nightly rate is ₹${c.pricing.defaultNightly}.` : 'No nightly rate has been recorded yet.';
    if (/restaurant|banquet|facility|facilities|pool|pickup|inventory/.test(text)) {
      const facilities: string[] = [];
      if (c.facilities.restaurant !== null) facilities.push(c.facilities.restaurant ? 'restaurant' : 'no restaurant');
      if (c.facilities.banquet !== null) facilities.push(c.facilities.banquet ? 'banquet hall' : 'no banquet hall');
      if (c.facilities.inventory !== null) facilities.push(c.facilities.inventory ? 'inventory management' : 'no inventory management');
      facilities.push(...c.facilities.otherFacilities);
      return facilities.length ? `The recorded facility details are: ${facilities.join(', ')}.` : 'No facility details have been recorded yet.';
    }
    if (/ready|readiness|progress|status|submitted|review/.test(text)) {
      const next = getNextRequirement(project);
      return project.status === 'needs-review' || project.status === 'approved' ? `This workspace is ${project.status === 'approved' ? 'approved' : 'submitted for review'} and is ready for the next operational step.` : `This workspace is in progress. ${next.key === 'complete' ? 'No required core detail is missing.' : `The next required detail is ${next.label}.`}`;
    }
    if (/missing|left|remaining|next|required|need/.test(text)) {
      const next = getNextRequirement(project);
      return next.key === 'complete' ? 'No required core detail is missing. You can add optional notes or submit the setup for review.' : `The next required detail is ${next.label}.`;
    }
    return 'I don’t have that detail recorded in this workspace yet. You can ask me about the property, contact details, rooms, timings, rates, facilities, or review status.';
  }

  private responseFor(project: Project, facts: string[], next: Requirement, options: { optionalDecline: boolean; repeated: boolean }): string {
    if (options.optionalDecline && next.key === 'complete') return 'That’s completely fine — I’ve marked the optional details as finished. Your core hotel setup is ready, so you can submit it for review whenever you’re ready.';
    const captured = facts.length ? `Thanks — I’ve saved ${this.joinNaturally(facts)}.` : 'Thanks, I’m keeping the details we already have.';
    if (next.key === 'complete') return `${captured}\n\nYour core setup is complete. You can submit it for review, or add optional rates, facilities, or operating notes if you’d like.`;
    const question = this.questionFor(next);
    const gentleRetry = options.repeated ? ' I may have missed the answer in your last message, so a short example will help.' : '';
    return `${captured}\n\n${question}${gentleRetry}\nFor example: “${next.example}”`;
  }

  private questionFor(requirement: Requirement) {
    const questions: Record<Requirement['key'], string> = {
      property: 'What name should I use for the hotel?',
      city: 'Where is the property located?',
      totalRooms: 'About how many rooms does the property have altogether?',
      roomTypes: 'What room types do you offer, and how many rooms are in each type?',
      policies: 'What are your usual check-in and checkout times?',
      facilities: 'Do you offer a restaurant, banquet hall, pool, airport pickup, or any other facilities? If not, just say “none”.',
      complete: 'Your core setup is complete.'
    };
    return questions[requirement.key];
  }

  private joinNaturally(items: string[]) {
    if (items.length < 2) return items[0] || 'the details';
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;
  }
}
