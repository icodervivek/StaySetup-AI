import cors from 'cors';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { env } from './config/env';
import { normalizeProject } from './domain/projects/project-domain';
import { OnboardingAssistant } from './domain/onboarding/assistant-service';
import { JsonDatabase } from './infrastructure/persistence/json-database';
import { KnowledgeRepository } from './infrastructure/knowledge/knowledge-repository';
import { GroqExtractor } from './infrastructure/ai/groq-extractor';
import { AdminAuthService } from './application/admin-auth-service';
import { ProjectService } from './application/project-service';
import { createAdminRouter } from './http/routes/admin.routes';
import { createProjectRouter } from './http/routes/project.routes';
import { createVoiceRouter } from './http/routes/voice.routes';
import { errorHandler } from './http/middleware/error-handler';
import { logger } from './infrastructure/logging/logger';
import { PostgresDatabase } from './infrastructure/persistence/postgres-database';

export async function createApplication() {
  const knowledge = new KnowledgeRepository(env.knowledgePath);
  await knowledge.load();
  const database = env.databaseUrl ? new PostgresDatabase(env.databaseUrl, normalizeProject) : new JsonDatabase(env.dbPath, normalizeProject);
  const projects = new ProjectService(database, new OnboardingAssistant(knowledge, new GroqExtractor()));
  const auth = new AdminAuthService();
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: env.webOrigin, credentials: true }));
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'same-origin');
    const startedAt = Date.now();
    res.on('finish', () => logger.info('http_request', { requestId, method: req.method, path: req.path, status: res.statusCode, durationMs: Date.now() - startedAt }));
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'roomnexa-api', time: new Date().toISOString() }));
  app.use('/api/admin', createAdminRouter(auth, projects));
  app.use('/api/projects', createProjectRouter(projects, auth));
  app.use('/api', createVoiceRouter());
  app.use(errorHandler);
  return { app, projects, auth, database };
}
