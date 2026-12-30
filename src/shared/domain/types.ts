export type Role = 'user' | 'assistant';
export type ProjectStatus = 'draft' | 'needs-review' | 'awaiting-customer-response' | 'approved' | 'rejected';
export type RequirementKey = 'property' | 'city' | 'totalRooms' | 'roomTypes' | 'policies' | 'facilities' | 'complete';

export type RoomType = {
  name: string;
  quantity: number;
  rate: number | null;
  source: string;
  confidence: number;
};

export type Configuration = {
  property: { name: string; city: string; totalRooms: number };
  roomTypes: RoomType[];
  policies: { checkIn: string; checkOut: string };
  pricing: { defaultNightly: number | null; currency: string };
  facilities: {
    restaurant: boolean | null;
    banquet: boolean | null;
    inventory: boolean | null;
    confirmed: boolean;
    otherFacilities: string[];
  };
};

export type Message = { id: string; role: Role; text: string; at: string; provider?: string; model?: string };
export type Memory = { facts: Record<string, unknown>; answered: string[]; lastRequirement: RequirementKey | null; summary: string };
export type ApprovedVersion = { version: number; at: string; hash: string; configuration: Configuration };

export type Project = {
  id: string;
  tenantId: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  consent: boolean;
  contact: { firstName: string; lastName: string; email: string; phone: string };
  configuration: Configuration;
  messages: Message[];
  documents: Array<Record<string, unknown>>;
  conflicts: Array<Record<string, unknown>>;
  memory: Memory;
  approvedVersion: ApprovedVersion | null;
  ownerTokenHash?: string;
};

export type AuditEvent = { id: string; projectId: string; actor: string; action: string; detail: Record<string, unknown>; at: string };
export type Database = { projects: Project[]; events: AuditEvent[] };
export type ProjectView = Project & { events: AuditEvent[] };

export type KnowledgeChunk = { id: string; title: string; content: string; tags: string[] };
export type Requirement = { key: RequirementKey; label: string; example?: string };
export type ValidationIssue = { code: string; message: string; severity: 'blocking' | 'warning'; field: string };
export type ValidationResult = { ready: boolean; progress: number; issues: ValidationIssue[] };

export type Update = {
  kind: 'totalRooms' | 'city' | 'roomType' | 'rate' | 'checkIn' | 'checkOut' | 'restaurant' | 'banquet' | 'inventory' | 'facility' | 'phone' | 'confirm';
  name?: string;
  value?: string | number | boolean;
  quantity?: number;
  rate?: number;
  confidence?: number;
};

export type AssistantResult = { reply: string; provider: string; model: string | null; facts: string[]; nextQuestion: Requirement };
