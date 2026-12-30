import { profiles, user, verification } from '@samepins/db';
import { LEAKED_PASSWORD, ROBOT_TOKEN } from '@samepins/test-utils';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  giveConsent,
  newEmail,
  newestCode,
  newMember,
  signIn,
  signUp,
  startTestApp,
  verifyEmail,
  type TestApp,
} from '../../test/sign-in-app';
import { createAuthRepository } from './auth.repository';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

async function readyVisitor(locale = 'en') {
  const visitor = app.visitor();
  await giveConsent(visitor, app.termsTextId, locale);

  return visitor;
}

const accountsOf = (email: string) =>
  app.db
    .select()
    .from(user)
    .leftJoin(profiles, eq(profiles.userId, user.id))
    .where(eq(user.email, email));

describe('creating an account', () => {
  it('sends a code in the chosen language; the code and the password sign the person in', async () => {
    const visitor = await readyVisitor('fr');
    const email = newEmail();

    const signedUp = await signUp(visitor, { email });
    const code = await newestCode(app, email);
    const before = await visitor.get('/api/v1/me');
    const verified = await verifyEmail(visitor, { email, code });
    const after = await visitor.get('/api/v1/me');

    expect(signedUp.body).toEqual({ status: 'ok' });
    expect(app.services.emails.find(({ to }) => to === email)).toMatchObject({ language: 'fr' });
    expect(code).toMatch(/^\d{6}$/);
    expect(before.status).toBe(401);
    expect(verified.body).toEqual({ status: 'ok' });
    expect(after.body).toMatchObject({
      email,
      displayName: 'Ana Pérez',
      handle: expect.stringMatching(/^ana_perez_\d+$/) as string,
      locale: 'fr',
      role: 'user',
      isDemo: false,
    });
  });

  it('keeps what the person agreed to, and when', async () => {
    const visitor = await readyVisitor();
    const email = newEmail();

    await signUp(visitor, { email });

    const [account] = await accountsOf(email);
    expect(account?.profiles).toMatchObject({
      termsTextId: app.termsTextId,
      termsAcceptedAt: expect.any(Date) as Date,
      minAgeConfirmedAt: expect.any(Date) as Date,
    });
  });

  it.each([
    ['a robot', { captchaToken: ROBOT_TOKEN }, { status: 403, code: 'CAPTCHA_FAILED' }],
    [
      'a leaked password',
      { password: LEAKED_PASSWORD },
      { status: 422, code: 'PASSWORD_COMPROMISED' },
    ],
    ['a short password', { password: 'short' }, { status: 400, code: 'VALIDATION_FAILED' }],
  ])('refuses %s, and creates nothing', async (_what, change, problem) => {
    const visitor = await readyVisitor();
    const email = newEmail();

    const response = await signUp(visitor, { email, ...change });

    expect(response.body).toMatchObject(problem);
    await expect(accountsOf(email)).resolves.toEqual([]);
  });

  it('refuses a password nobody could check, and says it is not the password', async () => {
    const visitor = await readyVisitor();
    const { AppError } = await import('../../shared/errors');
    vi.spyOn(app.services.leakedPasswords, 'include').mockRejectedValueOnce(
      new AppError(503, 'PASSWORD_CHECK_UNAVAILABLE', 'down'),
    );

    const response = await signUp(visitor, { email: newEmail() });

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ code: 'PASSWORD_CHECK_UNAVAILABLE' });
  });

  it('needs the consent first, given by this browser and not made up', async () => {
    const without = await signUp(app.visitor(), { email: newEmail() });
    const madeUp = await signUp(app.visitor(), { email: newEmail() }).set(
      'Cookie',
      `samepins.consent=${Buffer.from('{}').toString('base64url')}.signature`,
    );

    expect(without.body).toMatchObject({ status: 403, code: 'CONSENT_REQUIRED' });
    expect(madeUp.body).toMatchObject({ status: 403, code: 'CONSENT_REQUIRED' });
  });

  it('refuses consent to words that are not the current Terms', async () => {
    const response = await giveConsent(app.visitor(), '01890a5d-ac96-774b-bcce-b302099a8057');

    expect(response.body).toMatchObject({ status: 409, code: 'CONSENT_REQUIRED' });
  });
});

describe('an email that is taken', () => {
  it('gets the same answer as a new one; only its owner is told, by email', async () => {
    const { email } = await newMember(app);
    const stranger = await readyVisitor();

    const taken = await signUp(stranger, { email });
    const free = await signUp(stranger, { email: newEmail() });

    expect(taken.status).toBe(free.status);
    expect(taken.body).toEqual(free.body);
    await vi.waitFor(() => {
      expect(app.services.emails.filter(({ to }) => to === email).at(-1)?.content).toEqual({
        template: 'sign-up-attempt',
      });
    });
    await expect(accountsOf(email)).resolves.toHaveLength(1);
  });

  it('but never confirmed goes to whoever signs up next', async () => {
    const email = newEmail();
    await signUp(await readyVisitor(), { email, password: 'a stranger was here first' });
    await newestCode(app, email);
    const owner = await readyVisitor();

    await signUp(owner, { email });
    const code = await newestCode(app, email, 2);

    const stranger = await verifyEmail(app.visitor(), {
      email,
      code,
      password: 'a stranger was here first',
    });
    const verified = await verifyEmail(owner, { email, code });
    expect(stranger.body).toMatchObject({ status: 400, code: 'INVALID_CODE' });
    expect(verified.status).toBe(200);
    expect((await signIn(app.visitor(), { email })).status).toBe(200);
  });
});

it('takes the emailed code away together with an account nobody confirmed', async () => {
  const email = newEmail();
  await signUp(await readyVisitor(), { email });
  await newestCode(app, email);
  const codes = () =>
    app.db
      .select()
      .from(verification)
      .where(like(verification.identifier, `%${email}`));
  expect(await codes()).toHaveLength(1);

  await createAuthRepository(app.db).removeUnverified(email);

  expect(await codes()).toEqual([]);
});

describe('the emailed code', () => {
  it('gives one answer for a wrong code, a wrong password and an unknown email', async () => {
    const visitor = await readyVisitor();
    const email = newEmail();
    await signUp(visitor, { email });
    const code = await newestCode(app, email);
    const wrong = code === '000000' ? '111111' : '000000';

    const answers = [
      await verifyEmail(visitor, { email, code: wrong }),
      await verifyEmail(visitor, { email, code, password: 'not the password' }),
      await verifyEmail(visitor, { email: newEmail(), code }),
    ];

    for (const { body } of answers) {
      expect(body).toEqual({ ...answers[0]?.body, requestId: expect.any(String) as string });
      expect(body).toMatchObject({ status: 400, code: 'INVALID_CODE' });
    }
  });

  it('stops working after 5 wrong tries', async () => {
    const visitor = await readyVisitor();
    const email = newEmail();
    await signUp(visitor, { email });
    const code = await newestCode(app, email);
    const wrong = code === '000000' ? '111111' : '000000';

    for (let tries = 0; tries < 5; tries++) await verifyEmail(visitor, { email, code: wrong });

    expect((await verifyEmail(visitor, { email, code })).status).toBe(400);
  });

  it('can be sent again after a minute, not before', async () => {
    const visitor = await readyVisitor();
    const email = newEmail();
    const askAgain = () =>
      visitor
        .post('/api/auth/email-otp/send-verification-otp')
        .send({ email, captchaToken: 'a-person' });
    await signUp(visitor, { email });

    const tooSoon = await askAgain();
    await app.database.query('rti_owner', 'TRUNCATE rate_limit.counters');
    const later = await askAgain();

    expect(tooSoon.status).toBe(429);
    expect(Number(tooSoon.headers['retry-after'])).toBeGreaterThan(50);
    expect(later.status).toBe(200);
    await expect(newestCode(app, email, 2)).resolves.toMatch(/^\d{6}$/);
  });

  it('is never sent to an unknown or a confirmed address, and the answer does not tell', async () => {
    const { email: confirmed } = await newMember(app);
    await app.database.query('rti_owner', 'TRUNCATE rate_limit.counters');
    const sent = app.services.emails.length;

    for (const email of [confirmed, newEmail()]) {
      const response = await app
        .visitor()
        .post('/api/auth/email-otp/send-verification-otp')
        .send({ email, captchaToken: 'a-person' });

      expect(response.body).toEqual({ status: 'ok' });
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(app.services.emails).toHaveLength(sent);
  });
});
