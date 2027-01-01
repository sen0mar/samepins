// The fake Stripe as a program: `node main.ts` in the browser tests' stack (deploy/e2e/compose.fake-stripe.yaml).
// It answers under Stripe's own name there, so the app needs no setting for it.
import { readFileSync } from 'node:fs';
import { createServer as createPagesServer } from 'node:http';
import { createServer as createApiServer } from 'node:https';
import { createFakeStripeServer } from './fake-stripe-server.ts';

const setting = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing`);

  return value;
};

const answer = createFakeStripeServer({
  pagesUrl: setting('PAGES_URL'),
  webhookUrl: setting('WEBHOOK_URL'),
  webhookSecret: setting('WEBHOOK_SECRET'),
});

const certificate = {
  key: readFileSync(setting('TLS_KEY_FILE')),
  cert: readFileSync(setting('TLS_CERT_FILE')),
};

createApiServer(certificate, answer).listen(443);
createPagesServer(answer).listen(80);
