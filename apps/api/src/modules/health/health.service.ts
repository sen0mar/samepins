export interface HealthServiceDeps {
  pingDatabase: () => Promise<void>;
  now?: () => number;
  /** How long a ping result is reused (docs/backend/cross-cutting.md "Health and shutdown"). */
  cacheMs?: number;
}

export interface HealthService {
  isDatabaseUp: () => Promise<boolean>;
  /** Ready for traffic: the database answers and shutdown hasn't begun. */
  isReady: () => Promise<boolean>;
  beginShutdown: () => void;
}

export function createHealthService({
  pingDatabase,
  now = Date.now,
  cacheMs = 5000,
}: HealthServiceDeps): HealthService {
  let lastPing: { at: number; up: boolean } | undefined;
  let shuttingDown = false;

  const isDatabaseUp = async () => {
    if (lastPing && now() - lastPing.at < cacheMs) return lastPing.up;

    const up = await pingDatabase().then(
      () => true,
      () => false,
    );
    lastPing = { at: now(), up };

    return up;
  };

  return {
    isDatabaseUp,
    isReady: async () => !shuttingDown && (await isDatabaseUp()),
    beginShutdown: () => {
      shuttingDown = true;
    },
  };
}
