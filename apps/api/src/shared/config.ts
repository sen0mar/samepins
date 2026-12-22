import { z } from 'zod';

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

export interface Config {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  OPS_PORT: number;
  DATABASE_URL: string;
  LOG_LEVEL: LogLevel;
  SHUTDOWN_DELAY_MS: number;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  throw new Error(`not implemented: ${z.string().parse(env['DATABASE_URL'])}`);
}
