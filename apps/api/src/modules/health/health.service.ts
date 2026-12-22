export interface HealthServiceDeps {
  pingDatabase: () => Promise<void>;
  now?: () => number;
  cacheMs?: number;
}

export interface HealthService {
  isDatabaseUp: () => Promise<boolean>;
  isReady: () => Promise<boolean>;
  beginShutdown: () => void;
}

export function createHealthService(deps: HealthServiceDeps): HealthService {
  throw new Error(`not implemented: ${String(deps.cacheMs)}`);
}
