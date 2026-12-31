import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { createDb } from '@samepins/db';
import { createApp } from './app';
import { createLinkSigner } from './integrations/cloudfront';
import { createConsoleSender, createSesSender } from './integrations/email';
import { createPwnedPasswords } from './integrations/pwned-passwords';
import { createStripeModes } from './integrations/stripe';
import { createTurnstile } from './integrations/turnstile';
import { createHealthService } from './modules/health';
import { createAuthEmails } from './modules/notifications';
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
  const emails = createAuthEmails({
    databaseUrl: config.DATABASE_URL,
    sender: config.NODE_ENV === 'production' ? createSesSender() : createConsoleSender(),
    logger,
  });
  const { app, opsApp, settled } = createApp({
    logger,
    health,
    reportError: errorTracker?.report,
    db: createDb(pool),
    siteUrl: config.SITE_URL,
    secrets: { auth: config.BETTER_AUTH_SECRET, ipHmac: config.IP_HMAC_KEY },
    botCheck: createTurnstile({ secret: config.TURNSTILE_SECRET }),
    leakedPasswords: createPwnedPasswords(),
    sellerMode: config.STRIPE_MODE,
    stripe: createStripeModes(stripeSettings(config), logger),
    sendEmail: emails.send,
    signLink: linkSigner(config),
    devViewerCountry: config.DEV_VIEWER_COUNTRY,
  });

  // Not awaited: without its database the API still starts, and says so on its readiness probe.
  void emails.start();

  const http = await listen(app.listen(config.PORT));
  const ops = await listen(opsApp.listen(config.OPS_PORT));
  logger.info({ port: port(http), opsPort: port(ops) }, 'api listening');

  const stop = async () => {
    // Fail readiness first and wait, so Traefik stops sending new requests.
    health.beginShutdown();
    await sleep(config.SHUTDOWN_DELAY_MS);

    await Promise.all([close(http), close(ops)]);
    await settled();
    await emails.stop();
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
