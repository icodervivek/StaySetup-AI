import type { AuditEvent, Message, Project, ValidationResult } from '../../../shared/domain/types';

export type AdminSummary = { id: string; status: string; updatedAt: string; contact: { email: string }; property: Project['configuration']['property']; validation: Pick<ValidationResult, 'progress' | 'ready'>; roomCategories: number; messages: number };
export type AdminDetail = AdminSummary & { contact: Project['contact']; configuration: Project['configuration']; messages: Message[]; documents: Array<{ id: string; name: string; type: string; status: string }>; events: AuditEvent[]; nextQuestion: { label: string }; approvedVersion: Project['approvedVersion'] };
