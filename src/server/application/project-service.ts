import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Database, Project, ProjectView } from '../../shared/domain/types';
import { addAuditEvent, cleanText, createProject, hashOwnerToken, now } from '../domain/projects/project-domain';
import { OnboardingAssistant } from '../domain/onboarding/assistant-service';
import { validateProject } from '../domain/onboarding/validation';
import { getNextRequirement } from '../domain/onboarding/requirements';
import type { DatabaseStore } from '../infrastructure/persistence/database-store';
import { env } from '../config/env';

export class ProjectService {
  constructor(private readonly database: DatabaseStore, private readonly assistant: OnboardingAssistant) {}

  async create(input: Record<string, unknown>): Promise<ProjectView & { accessToken: string }> {
    if (!input.consent) throw new ServiceError(422, 'Consent is required before creating an onboarding project.');
    if (!input.firstName || !input.email || !input.phone || !input.propertyName) throw new ServiceError(422, 'First name, official email, contact number, and property name are required.');
    if (cleanText(input.phone).replace(/\D/g, '').length < 7) throw new ServiceError(422, 'Enter a valid contact number with at least 7 digits.');
    const db = await this.database.load();
    const created = createProject(input);
    const project = created.project;
    db.projects.push(project);
    addAuditEvent(db, project.id, 'customer', 'project-created');
    await this.database.save(db);
    return { ...this.view(project, db), accessToken: created.accessToken };
  }

  async get(id: string): Promise<ProjectView> {
    const db = await this.database.load();
    return this.view(this.find(db, id), db);
  }

  async authorizeOwner(id: string, token: string) {
    const db = await this.database.load();
    const project = this.find(db, id);
    if (!project.ownerTokenHash) return env.nodeEnv !== 'production';
    const provided = Buffer.from(hashOwnerToken(token));
    const expected = Buffer.from(project.ownerTokenHash);
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  }

  async addMessage(id: string, message: string) {
    const db = await this.database.load();
    const project = this.find(db, id);
    project.messages.push({ id: randomUUID(), role: 'user', text: message, at: now() });
    const result = await this.assistant.process(project, message);
    project.messages.push({ id: randomUUID(), role: 'assistant', text: result.reply, at: now(), provider: result.provider, model: result.model || undefined });
    project.updatedAt = now();
    addAuditEvent(db, project.id, 'customer', 'message-added', { provider: result.provider, model: result.model, facts: result.facts });
    await this.database.save(db);
    return { project: this.view(project, db), result };
  }

  async submit(id: string): Promise<ProjectView> {
    const db = await this.database.load();
    const project = this.find(db, id);
    const validation = validateProject(project);
    project.status = validation.ready ? 'needs-review' : 'draft';
    project.updatedAt = now();
    addAuditEvent(db, project.id, 'customer', 'submitted', { ready: validation.ready });
    await this.database.save(db);
    return this.view(project, db);
  }

  async review(id: string, action: string, reason: string): Promise<ProjectView> {
    const db = await this.database.load();
    const project = this.find(db, id);
    const validation = validateProject(project);
    if (action === 'approve' && !validation.ready) throw new ServiceError(409, 'Blocking issues must be resolved before approval.', validation);
    if (!['approve', 'reject', 'request-info'].includes(action)) throw new ServiceError(422, 'Unsupported review action');
    project.status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'awaiting-customer-response';
    if (action === 'approve') {
      const snapshot = structuredClone(project.configuration);
      project.approvedVersion = { version: (project.approvedVersion?.version || 0) + 1, at: now(), hash: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'), configuration: snapshot };
    }
    project.updatedAt = now();
    addAuditEvent(db, project.id, 'admin', `project-${action}`, { reason: cleanText(reason) });
    await this.database.save(db);
    return this.view(project, db);
  }

  async list(): Promise<Array<ReturnType<ProjectService['summary']>>> {
    const db = await this.database.load();
    return db.projects.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).map(project => this.summary(project));
  }

  async detail(id: string) {
    const db = await this.database.load();
    const project = this.find(db, id);
    return { ...this.view(project, db), validation: validateProject(project), nextQuestion: getNextRequirement(project) };
  }

  summary(project: Project) {
    return { id: project.id, status: project.status, updatedAt: project.updatedAt, contact: project.contact, property: project.configuration.property, validation: validateProject(project), roomCategories: project.configuration.roomTypes.length, messages: project.messages.length };
  }

  private find(db: Database, id: string) {
    const project = db.projects.find(item => item.id === id);
    if (!project) throw new ServiceError(404, 'Project not found');
    return project;
  }

  private view(project: Project, db: Database): ProjectView & { validation: ReturnType<typeof validateProject>; nextQuestion: ReturnType<typeof getNextRequirement> } {
    const { ownerTokenHash: _ownerTokenHash, ...safeProject } = project;
    return { ...safeProject, events: db.events.filter(event => event.projectId === project.id), validation: validateProject(project), nextQuestion: getNextRequirement(project) };
  }
}

export class ServiceError extends Error {
  constructor(public readonly statusCode: number, message: string, public readonly details?: unknown) { super(message); }
}
