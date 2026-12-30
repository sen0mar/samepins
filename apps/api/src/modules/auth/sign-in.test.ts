import { profiles, session, user } from '@samepins/db';
import { ROBOT_TOKEN } from '@samepins/test-utils';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  giveConsent,
  newEmail,
  newestCode,
  newMember,
  signIn,
  signUp,
  startTestApp,
  type TestApp,
} from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

const change = async (email: string, values: Partial<typeof profiles.$inferInsert>) => {
  const [found] = await app.db.select().from(user).where(eq(user.email, email));
  await app.db
    .update(profiles)
    .set(values)
    .where(eq(profiles.userId, found?.id ?? ''));
};

describe('signing in and out', () => {
  it('opens a session, which signing out ends for good', async () => {
    const { visitor, email } = await newMember(app);

    const signedOut = await visitor.post('/api/auth/sign-out');
    const without = await visitor.get('/api/v1/me');
    const signedIn = await signIn(visitor, { email: email.toUpperCase() });
    const cookie = String(signedIn.headers['set-cookie']);
    const again = await visitor.get('/api/v1/me');

    expect(signedOut.body).toEqual({ status: 'ok' });
    expect(without.status).toBe(401);
    expect(signedIn.body).toEqual({ status: 'ok' });
    expect(cookie).toMatch(/samepins\.session_token=[^;]+;.*HttpOnly/);
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Domain=');
    expect(again.body).toMatchObject({ email });
  });

  it('answers the same for a wrong password and an unknown email', async () => {
    const { email } = await newMember(app);

    const wrong = await signIn(app.visitor(), { email, password: 'not the password' });
    const unknown = await signIn(app.visitor(), { email: newEmail() });

    expect(wrong.body).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    expect(unknown.body).toEqual({ ...wrong.body, requestId: expect.any(String) as string });
  });

  it('refuses a robot', async () => {
    const { email } = await newMember(app);

    const response = await signIn(app.visitor(), { email, captchaToken: ROBOT_TOKEN });

    expect(response.body).toMatchObject({ status: 403, code: 'CAPTCHA_FAILED' });
  });

  it('before confirming the email: sends a new code, unless one has just left', async () => {
    const visitor = app.visitor();
    const email = newEmail();
    await giveConsent(visitor, app.termsTextId);
    await signUp(visitor, { email });
    await newestCode(app, email);

    const rightAway = await signIn(visitor, { email });
    await app.database.query('rti_owner', 'TRUNCATE rate_limit.counters');
    const later = await signIn(visitor, { email });

    expect(rightAway.body).toMatchObject({ status: 403, code: 'EMAIL_NOT_VERIFIED' });
    expect(later.body).toMatchObject({ status: 403, code: 'EMAIL_NOT_VERIFIED' });
    await expect(newestCode(app, email, 2)).resolves.toMatch(/^\d{6}$/);
    expect(app.services.emails.filter(({ to }) => to === email)).toHaveLength(2);
  });

  it('allows 10 tries per email in 15 minutes, from wherever they come', async () => {
    const email = newEmail();
    const statuses: number[] = [];

    for (let tries = 0; tries < 11; tries++) {
      statuses.push((await signIn(app.visitor(), { email })).status);
    }

    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
  });

  it('allows 30 tries per network in 15 minutes, whatever the email', async () => {
    const visitor = app.visitor('203.0.113.9');
    const statuses: number[] = [];

    for (let tries = 0; tries < 31; tries++) {
      statuses.push((await signIn(visitor, { email: newEmail() })).status);
    }

    expect(statuses).toEqual([...Array<number>(30).fill(401), 429]);
  });
});

describe('a session', () => {
  it('stores no address of the visitor', async () => {
    await newMember(app);

    const addresses = await app.db.selectDistinct({ ip: session.ipAddress }).from(session);

    expect(addresses.every(({ ip }) => !ip)).toBe(true);
  });

  it('ends at once for someone suspended, who cannot sign in again either', async () => {
    const { visitor, email } = await newMember(app);
    await change(email, { suspendedAt: new Date() });

    const open = await visitor.get('/api/v1/me');
    const again = await signIn(app.visitor(), { email });

    expect(open.body).toMatchObject({ status: 403, code: 'ACCOUNT_SUSPENDED' });
    expect(again.body).toMatchObject({ status: 403, code: 'ACCOUNT_SUSPENDED' });
  });

  it('comes back when the suspension is over', async () => {
    const { visitor, email } = await newMember(app);
    await change(email, { suspendedAt: new Date(0), suspendedUntil: new Date(1) });

    expect((await visitor.get('/api/v1/me')).status).toBe(200);
  });

  it('from before a cut-off no longer counts', async () => {
    const { visitor, email } = await newMember(app);
    await change(email, { sessionsValidAfter: new Date(Date.now() + 1000) });

    expect((await visitor.get('/api/v1/me')).status).toBe(401);
  });

  it('without a profile says so, and giving consent finishes the account', async () => {
    const { visitor, email } = await newMember(app);
    await app.database.query(
      'rti_owner',
      'DELETE FROM app.profiles USING auth."user" u WHERE u.id = user_id AND u.email = $1',
      [email],
    );

    const incomplete = await visitor.get('/api/v1/me');
    await giveConsent(visitor, app.termsTextId, 'es');
    const complete = await visitor.get('/api/v1/me');

    expect(incomplete.body).toMatchObject({ status: 409, code: 'PROFILE_INCOMPLETE' });
    expect(complete.body).toMatchObject({ email, locale: 'es' });
  });
});

it('on the real site, sends cookies only over HTTPS', async () => {
  const live = await startTestApp({ siteUrl: 'https://samepins.com' });

  const response = await giveConsent(live.visitor(), live.termsTextId);
  await live.stop();

  expect(String(response.headers['set-cookie'])).toMatch(/^__Secure-samepins\.consent=.*Secure/);
});

it('refuses a request another site sends in the visitor’s name', async () => {
  const response = await app
    .visitor()
    .post('/api/auth/sign-out')
    .set('Origin', 'https://evil.example');

  expect(response.body).toMatchObject({ status: 403, code: 'WRONG_ORIGIN' });
});
