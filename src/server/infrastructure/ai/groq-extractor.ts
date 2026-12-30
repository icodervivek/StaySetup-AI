import type { Project, Update, KnowledgeChunk } from '../../../shared/domain/types';
import { env } from '../../config/env';
import { extractionSchema, type ExtractionResult } from '../../domain/onboarding/extraction';

export class GroqExtractor {
  async extract(project: Project, message: string, knowledge: KnowledgeChunk[]): Promise<ExtractionResult | null> {
    if (!env.groqKey) return null;
    const retrieved = knowledge.map(chunk => `${chunk.title}: ${chunk.content}`).join('\n');
    const prompt = `Current structured hotel memory:\n${JSON.stringify(project.memory.facts)}\n\nCurrent next requirement:\n${project.memory.lastRequirement || 'unknown'}\n\nRelevant Roomnexa knowledge:\n${retrieved || 'No matching knowledge.'}\n\nConversation:\n${project.messages.slice(-10).map(item => `${item.role}: ${item.text}`).join('\n')}\n\nLatest owner message:\n${message}`;
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.groqKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.groqChatModel,
        temperature: 0.25,
        max_completion_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a careful hotel onboarding analyst. Understand the owner’s meaning and conversational context, not just exact keywords. Extract only facts explicitly stated or clearly implied by the latest message into JSON: {"updates":[{"kind":"totalRooms|city|roomType|rate|checkIn|checkOut|restaurant|banquet|inventory|facility|phone|confirm", "name":"", "value":"", "quantity":0, "rate":0, "confidence":0.0}]}. Never invent values. Respect corrections and negative answers: “we do not have a banquet hall”, “we do not offer one”, “none”, and “nothing else” are meaningful updates. If the owner says they have nothing else to add, emit confirm. Do not repeat a previous question as an extracted fact. Use active structured memory and relevant knowledge as context.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    if (!response.ok) throw new Error(`Groq request failed (${response.status})`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return extractionSchema.parse(JSON.parse(payload.choices?.[0]?.message?.content || '{}'));
  }
}
