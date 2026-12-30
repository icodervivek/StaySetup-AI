import { fileURLToPath } from 'node:url';
import { env } from '../src/server/config/env';
import { createApplication } from '../src/server/app';
import { logger } from '../src/server/infrastructure/logging/logger';

const application = await createApplication();
export const app = application.app;
export const projects = application.projects;
export const auth = application.auth;
export const database = application.database;

export async function start() {
  const server = app.listen(env.port, () => logger.info('api_started', { port: env.port, environment: env.nodeEnv }));
  const shutdown = (signal: string) => {
    logger.info('api_shutdown_requested', { signal });
    server.close(error => {
      if (error) { logger.error('api_shutdown_failed', { message: error.message }); process.exitCode = 1; }
      else void (application.database.close ? application.database.close().then(() => logger.info('api_stopped')) : Promise.resolve().then(() => logger.info('api_stopped')));
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await start();
