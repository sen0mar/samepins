import type { Config } from './shared/config';

export interface RunningApi {
  ports: { http: number; ops: number };
  stop: () => Promise<void>;
}

export function startApi(config: Config): Promise<RunningApi> {
  return Promise.reject(new Error(`not implemented: ${String(config.PORT)}`));
}
