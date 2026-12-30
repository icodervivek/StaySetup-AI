import { z } from 'zod';

const optionalText = z.string().trim().max(500).optional().default('');

export const createProjectSchema = z.object({
  consent: z.literal(true, { error: 'Consent is required before creating a workspace.' }),
  firstName: z.string().trim().min(1).max(100),
  lastName: optionalText,
  email: z.string().trim().email().max(320),
  phone: z.string().trim().min(7).max(40),
  propertyName: z.string().trim().min(1).max(200),
  city: optionalText,
  totalRooms: z.number().int().positive().max(100000).optional().default(0)
});

export const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) });

export const reviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'request-info']),
  reason: z.string().trim().max(2000).optional().default('')
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(200)
});

export const voiceSchema = z.object({
  audioBase64: z.string().min(20).max(15_000_000),
  mimeType: z.string().trim().max(100).optional().default('audio/webm')
});

export const speechSchema = z.object({ text: z.string().trim().min(1).max(10_000) });

export function validationError(result: { error: { issues: Array<{ path: PropertyKey[]; message: string }> } }) {
  const first = result.error.issues[0];
  const field = first?.path.map(String).join('.') || '';
  const error = field === 'phone' ? 'A valid contact number is required.' : field === 'consent' ? 'Consent is required before creating a workspace.' : 'Invalid request';
  return {
    error,
    details: result.error.issues.map(issue => ({ field: issue.path.map(String).join('.'), message: issue.message }))
  };
}
