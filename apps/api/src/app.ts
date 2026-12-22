import type { Express } from 'express';
import type { Logger } from 'pino';
import type { HealthService } from './modules/health';

export interface AppDeps {
  logger: Logger;
  health: HealthService;
}

export function createApp(deps: AppDeps): { app: Express; opsApp: Express } {
  throw new Error(`not implemented: ${typeof deps.health}`);
}
