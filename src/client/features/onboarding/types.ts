import type { AuditEvent, Project, Requirement, ValidationResult } from '../../../shared/domain/types';

export type OwnerProject = Project & {
  accessToken?: string;
  events: AuditEvent[];
  validation: ValidationResult;
  nextQuestion: Requirement;
};
