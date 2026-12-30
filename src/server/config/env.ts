import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const serverRoot = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(serverRoot, '..', '..', '..');

const parsed = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().url().optional(),
  ROOMNEXA_DB_PATH: z.string().optional(),
  GROQ_API_KEY: z.string().default(''),
  GROQ_CHAT_MODEL: z.string().default('openai/gpt-oss-20b'),
  GROQ_TRANSCRIPTION_MODEL: z.string().default('whisper-large-v3-turbo'),
  GROQ_TTS_MODEL: z.string().default('canopylabs/orpheus-v1-english'),
  ADMIN_EMAIL: z.string().email().default('admin@roomnexa.local'),
  ADMIN_PASSWORD: z.string().min(8).default('change-me-now')
}).superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && !value.DATABASE_URL) context.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'DATABASE_URL is required in production.' });
  if (value.NODE_ENV === 'production' && value.ADMIN_PASSWORD === 'change-me-now') context.addIssue({ code: 'custom', path: ['ADMIN_PASSWORD'], message: 'ADMIN_PASSWORD must be changed in production.' });
}).parse(process.env);

export const env = {
  nodeEnv: parsed.NODE_ENV,
  projectRoot,
  dataDir: path.join(projectRoot, 'data'),
  dbPath: parsed.ROOMNEXA_DB_PATH || path.join(projectRoot, 'data', 'db.json'),
  knowledgePath: path.join(projectRoot, 'data', 'knowledge.json'),
  port: parsed.API_PORT,
  webOrigin: parsed.WEB_ORIGIN,
  databaseUrl: parsed.DATABASE_URL,
  groqKey: parsed.GROQ_API_KEY,
  groqChatModel: parsed.GROQ_CHAT_MODEL,
  groqTranscriptionModel: parsed.GROQ_TRANSCRIPTION_MODEL,
  groqTtsModel: parsed.GROQ_TTS_MODEL,
  adminEmail: parsed.ADMIN_EMAIL,
  adminPassword: parsed.ADMIN_PASSWORD
} as const;
