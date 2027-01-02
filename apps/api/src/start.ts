import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { createDb } from '@samepins/db';
import { createApp } from './app';
import { createLinkSigner } from './integrations/cloudfront';
import { createConsoleSender, createSesSender } from './integrations/email';
import { connectPhotos } from './integrations/photos';
import { createPhoton } from './integrations/photon';
import { createPwnedPasswords } from './integrations/pwned-passwords';
import { createStripeModes } from './integrations/stripe';
import { createTurnstile } from './integrations/turnstile';
import { createHealthService } from './modules/health';
import { createAuthEmails, createJobQueue, sendLoggedEmails } from './modules/notifications';
import { createResultsReader, deletePhotoFiles } from './modules/photos';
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
  const db = createDb(pool);
  const jobs = createJobQueue({ databaseUrl: config.DATABASE_URL, logger });
  const sender = config.NODE_ENV === 'production' ? createSesSender() : createConsoleSender();
  const { storage: photoStorage, queue: photoQueue } = connectPhotos(config);
  const { app, opsApp, settled, contentOf, readPhotoResult } = createApp({
    logger,
    health,
    reportError: errorTracker?.report,
    db,
    siteUrl: config.SITE_URL,
    secrets: { auth: config.BETTER_AUTH_SECRET, ipHmac: config.IP_HMAC_KEY },
    botCheck: createTurnstile({ secret: config.TURNSTILE_SECRET }),
    leakedPasswords: createPwnedPasswords(),
    sellerMode: config.STRIPE_MODE,
    vatScheme: config.VAT_SCHEME,
    stripe: createStripeModes(stripeSettings(config), logger),
    sendEmail: createAuthEmails({ jobs, sender }),
    sendJob: jobs.send,
    signLink: linkSigner(config),
    photoStorage,
    placeSearch: createPhoton(),
    devViewerCountry: config.DEV_VIEWER_COUNTRY,
  });

  sendLoggedEmails({ db, jobs, sender, contentOf });
  if (photoStorage) deletePhotoFiles(jobs, photoStorage);

  // Not awaited: without its database the API still starts, and says so on its readiness probe.
  void jobs.start();

  const http = await listen(app.listen(config.PORT));
  const ops = await listen(opsApp.listen(config.OPS_PORT));
  logger.info({ port: port(http), opsPort: port(ops) }, 'api listening');

  const photoResults =
    photoQueue && createResultsReader({ queue: photoQueue, readResult: readPhotoResult, logger });

  const stop = async () => {
    // Fail readiness first and wait, so Traefik stops sending new requests.
    health.beginShutdown();
    await sleep(config.SHUTDOWN_DELAY_MS);

    await Promise.all([close(http), close(ops)]);
    await Promise.all([settled(), photoResults?.stop()]);
    await jobs.stop();
    await pool.end();
    logger.info('api stopped');
  };

  return { ports: { http: port(http), ops: port(ops) }, stop };
}

/** Without a key, photos have plain links: right on a laptop, refused by CloudFront. */
function linkSigner({ CLOUDFRONT_PRIVATE_KEY: privateKey, CLOUDFRONT_KEY_PAIR_ID: id }: Config) {
  return privateKey && id ? createLinkSigner({ id, privateKey }) : undefined;
}

const stripeSettings = (config: Config) => ({
  testKey: config.STRIPE_TEST_SECRET_KEY,
  testWebhookSecret: config.STRIPE_WEBHOOK_SECRET_TEST,
  liveKey: config.STRIPE_LIVE_SECRET_KEY,
  liveWebhookSecret: config.STRIPE_WEBHOOK_SECRET_LIVE,
});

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
