import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { AuditEvent, Configuration, Project, ProjectView } from '../../../shared/domain/types';

export function now() { return new Date().toISOString(); }
export function cleanText(value: unknown) { return typeof value === 'string' ? value.trim().replace(/[<>]/g, '') : ''; }

export function extractPhone(value: string) {
  const match = value.match(/(?:contact|phone|mobile|telephone|whatsapp)(?:\s+(?:number|no\.?))?\s*(?:is|:|-)?\s*(\+?[\d][\d\s().-]{6,}[\d])/i);
  return match ? match[1].replace(/[().]/g, '').replace(/\s+/g, ' ').trim() : '';
}

export function baseConfiguration(input: Record<string, unknown>): Configuration {
  return {
    property: { name: cleanText(input.propertyName), city: cleanText(input.city), totalRooms: Number(input.totalRooms) || 0 },
    roomTypes: [],
    policies: { checkIn: '', checkOut: '' },
    pricing: { defaultNightly: null, currency: 'INR' },
    facilities: { restaurant: null, banquet: null, inventory: null, confirmed: false, otherFacilities: [] }
  };
}

export function hashOwnerToken(token: string) { return createHash('sha256').update(token).digest('hex'); }

export function createProject(input: Record<string, unknown>): { project: Project; accessToken: string } {
  const at = now();
  const accessToken = randomBytes(32).toString('base64url');
  return { accessToken, project: {
    id: randomUUID(), tenantId: 'roomnexa-default', status: 'draft', createdAt: at, updatedAt: at, consent: Boolean(input.consent),
    contact: { firstName: cleanText(input.firstName), lastName: cleanText(input.lastName), email: cleanText(input.email), phone: cleanText(input.phone) },
    configuration: baseConfiguration(input), messages: [], documents: [], conflicts: [],
    memory: { facts: {}, answered: [], lastRequirement: null, summary: '' }, approvedVersion: null, ownerTokenHash: hashOwnerToken(accessToken)
  } };
}

export function normalizeProject(project: Project): Project {
  project.configuration.pricing ||= { defaultNightly: null, currency: 'INR' };
  project.configuration.facilities.otherFacilities ||= [];
  project.memory ||= { facts: {}, answered: [], lastRequirement: null, summary: '' };
  project.messages ||= []; project.documents ||= []; project.conflicts ||= [];
  if (!project.contact.phone) {
    const previousPhone = [...project.messages].reverse().map(item => extractPhone(item.text)).find(Boolean);
    if (previousPhone) project.contact.phone = previousPhone;
  }
  return project;
}

export function addAuditEvent(database: { events: AuditEvent[] }, projectId: string, actor: string, action: string, detail: Record<string, unknown> = {}) {
  database.events.push({ id: randomUUID(), projectId, actor, action, detail, at: now() });
}

export function projectView(project: Project, events: AuditEvent[]): ProjectView {
  return { ...project, events: events.filter(event => event.projectId === project.id) };
}

export function projectAdminSummary(project: Project, validation: unknown) {
  return { id: project.id, status: project.status, updatedAt: project.updatedAt, contact: project.contact, property: project.configuration.property, validation, roomCategories: project.configuration.roomTypes.length, messages: project.messages.length };
}
