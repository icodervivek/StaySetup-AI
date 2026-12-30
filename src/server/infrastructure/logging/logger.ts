type LogContext = Record<string, unknown>;

function write(level: 'info' | 'warn' | 'error', event: string, context: LogContext = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), level, event, ...context });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

export const logger = {
  info: (event: string, context?: LogContext) => write('info', event, context),
  warn: (event: string, context?: LogContext) => write('warn', event, context),
  error: (event: string, context?: LogContext) => write('error', event, context)
};
