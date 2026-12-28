import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { createApp } from './app';
import { createHealthService } from './modules/health';
import type { Config } from './shared/config';
import { createPool, pingDatabase } from './shared/db';
import { errorTracker } from './shared/error-tracker';
import { createLogger } from './shared/logger';

export interface RunningApi {
  ports: { http: number; ops: number };
  /** Graceful shutdown (docs/backend/cross-cutting.md "Health and shutdown"). */
  stop: () => Promise<void>;
}

/** Starts the public and ops listeners; `stop()` drains them and closes the pool. */
export async function startApi(config: Config): Promise<RunningApi> {
  const logger = createLogger(config.LOG_LEVEL);
  const pool = createPool(config.DATABASE_URL, logger);
  const health = createHealthService({ pingDatabase: () => pingDatabase(pool) });
  const { app, opsApp } = createApp({ logger, health, reportError: errorTracker?.report });

  const http = await listen(app.listen(config.PORT));
  const ops = await listen(opsApp.listen(config.OPS_PORT));
  logger.info({ port: port(http), opsPort: port(ops) }, 'api listening');

  const stop = async () => {
    // Fail readiness first and wait, so Traefik stops sending new requests.
    health.beginShutdown();
    await sleep(config.SHUTDOWN_DELAY_MS);

    await Promise.all([close(http), close(ops)]);
    await pool.end();
    logger.info('api stopped');
  };

  return { ports: { http: port(http), ops: port(ops) }, stop };
}

function listen(server: Server): Promise<Server> {
  return new Promise((resolve, reject) => {
    server.once('listening', () => {
      resolve(server);
    });
    server.once('error', reject);
  });
}

/** Stops accepting connections, closes idle keep-alive ones, waits for in-flight requests. */
function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
    server.closeIdleConnections();
  });
}

function port(server: Server): number {
  return (server.address() as AddressInfo).port;
}
