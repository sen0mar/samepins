import { ROLES, type Db } from '@samepins/db';
import { LANGUAGES } from '@samepins/shared';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { randomInt, randomUUID } from 'node:crypto';
import pino from 'pino';
import request from 'supertest';
import { vi } from 'vitest';
import { createApp, type BuiltApp } from '../app';
import { createPool } from '../shared/db';
import { testAppDeps, type TestAppChange } from './app-deps';

const PASSWORD = 'three pins and a map';

export interface TestApp {
  database: TestDatabase;
  db: Db;
  services: ReturnType<typeof testAppDeps>['services'];
  contentOf: BuiltApp['contentOf'];
  readPhotoResult: BuiltApp['readPhotoResult'];
  /** The current Terms in English. */
  termsTextId: string;
  /** A browser that keeps its cookies, on a network of its own. */
  visitor: (ip?: string) => Visitor;
  stop: () => Promise<void>;
}

export type Visitor = ReturnType<typeof request.agent>;

/** The real app on a database of its own; only the services outside are fakes. */
export async function startTestApp(change: TestAppChange = {}): Promise<TestApp> {
  const database = await createTestDatabase();
  const pool = createPool(database.urlFor(ROLES.app), pino({ level: 'silent' }));
  const { deps, services } = testAppDeps(pool, change);
  const { app, settled, contentOf, readPhotoResult } = createApp(deps);
  const { db, siteUrl } = deps;

  return {
    database,
    db,
    services,
    contentOf,
    readPhotoResult,
    termsTextId: await publishTerms(database),
    visitor: (ip = randomIp()) =>
      request.agent(app).set({ Origin: siteUrl, 'CloudFront-Viewer-Address': `${ip}:443` }),
    stop: async () => {
      await settled();
      await pool.end();
      await database.drop();
    },
  };
}

/** Version 100, so it is the current one whatever the migrations have published. */
async function publishTerms(database: TestDatabase): Promise<string> {
  const ids = await Promise.all(
    LANGUAGES.map(async (language) => {
      const [row] = await database.query<{ id: string }>(
        ROLES.owner,
        `INSERT INTO app.legal_texts (kind, version, locale, body)
         VALUES ('terms', 100, $1, 'The test Terms') RETURNING id`,
        [language],
      );

      return row?.id ?? '';
    }),
  );

  return ids[LANGUAGES.indexOf('en')] ?? '';
}

const randomIp = () =>
  `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(256))}`;

export const newEmail = () => `ana-${randomUUID()}@example.com`;

export const giveConsent = (visitor: Visitor, termsTextId: string, locale = 'en') =>
  visitor.post('/api/v1/auth/signup-consent').send({ termsTextId, ageConfirmed: true, locale });

export const signUp = (visitor: Visitor, body: { email: string; [field: string]: unknown }) =>
  visitor
    .post('/api/auth/sign-up/email')
    .send({ name: 'Ana Pérez', password: PASSWORD, captchaToken: 'a-person', ...body });

export const signIn = (visitor: Visitor, body: { email: string; [field: string]: unknown }) =>
  visitor
    .post('/api/auth/sign-in/email')
    .send({ password: PASSWORD, captchaToken: 'a-person', ...body });

export const verifyEmail = (
  visitor: Visitor,
  body: { email: string; code: string; password?: string },
) => visitor.post('/api/auth/email-otp/verify-email').send({ password: PASSWORD, ...body });

/** The newest code sent to an address. Emails leave after the answer, so it may take a moment. */
export function newestCode({ services }: TestApp, email: string, emailsSoFar = 1): Promise<string> {
  return vi.waitFor(() => {
    const codes = services.emails
      .filter(({ to, content }) => to === email && content.template === 'verification-code')
      .map(({ content }) => content.code ?? '');
    if (codes.length < emailsSoFar) throw new Error(`${String(codes.length)} codes so far`);

    return codes.at(-1) ?? '';
  });
}

export const requestReset = (visitor: Visitor, body: { email: string; captchaToken?: string }) =>
  visitor.post('/api/auth/request-password-reset').send({ captchaToken: 'a-person', ...body });

export const resetPassword = (visitor: Visitor, body: { token: string; newPassword: string }) =>
  visitor.post('/api/auth/reset-password').send(body);

export const changePassword = (
  visitor: Visitor,
  body: { newPassword: string; currentPassword?: string },
) => visitor.post('/api/auth/change-password').send({ currentPassword: PASSWORD, ...body });

/** Every email to an address so far, or only those of one kind. */
export const emailsTo = ({ services }: TestApp, email: string, template?: string) =>
  services.emails.filter(
    ({ to, content }) => to === email && (!template || content.template === template),
  );

/** The secret in the newest reset link sent to an address. */
export function newestResetToken(app: TestApp, email: string, linksSoFar = 1): Promise<string> {
  return vi.waitFor(() => {
    const links = emailsTo(app, email, 'password-reset').map(({ content }) => content.link ?? '');
    if (links.length < linksSoFar) throw new Error(`${String(links.length)} links so far`);

    return new URLSearchParams(new URL(links.at(-1) ?? '').hash.slice(1)).get('token') ?? '';
  });
}

/** Someone who has just created an account and confirmed it: signed in. */
export async function newMember(app: TestApp, email = newEmail()) {
  const visitor = app.visitor();
  await giveConsent(visitor, app.termsTextId);
  await signUp(visitor, { email });
  const response = await verifyEmail(visitor, { email, code: await newestCode(app, email) });
  if (response.status !== 200) throw new Error(`could not sign up: ${response.text}`);

  return { visitor, email };
}
