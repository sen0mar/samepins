import { account, profiles, user, verification } from '@samepins/db';
import { LEAKED_PASSWORD, ROBOT_TOKEN } from '@samepins/test-utils';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  emailsTo,
  giveConsent,
  newEmail,
  newestResetToken,
  newMember,
  requestReset,
  resetPassword,
  signIn,
  signUp,
  startTestApp,
  type TestApp,
} from '../../../test/sign-in-app';

const NEW_PASSWORD = 'four quiet blue lamps';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

/** Asks for a link, and returns the secret it carries. */
async function askForLink(email: string, linksSoFar = 1): Promise<string> {
  await requestReset(app.visitor(), { email });

  return newestResetToken(app, email, linksSoFar);
}

const accountOf = async (email: string) => {
  const [row] = await app.db.select().from(user).where(eq(user.email, email));
  if (!row) throw new Error('no such account');

  return row;
};

describe('asking for a reset link', () => {
  it('emails a link to our own page, with the secret where no server sees it', async () => {
    const { email } = await newMember(app);

    const token = await askForLink(email);

    expect(emailsTo(app, email, 'password-reset')).toEqual([
      {
        to: email,
        language: 'en',
        content: {
          template: 'password-reset',
          link: `http://samepins.test/reset-password#token=${token}`,
        },
      },
    ]);
    expect(token).toMatch(/^\w{24,}$/);
  });

  it('writes in the language of the account, whatever page asked', async () => {
    const { email } = await newMember(app);
    const { id } = await accountOf(email);
    await app.db.update(profiles).set({ locale: 'es' }).where(eq(profiles.userId, id));

    await askForLink(email);

    const [sent] = emailsTo(app, email, 'password-reset');
    expect(sent?.language).toBe('es');
    expect(sent?.content.link).toMatch(/^http:\/\/samepins\.test\/es\/reset-password#token=/);
  });

  it('answers the same for an unknown email, and writes to nobody', async () => {
    const { email } = await newMember(app);
    const unknown = newEmail();

    const known = await requestReset(app.visitor(), { email });
    const other = await requestReset(app.visitor(), { email: unknown });
    await newestResetToken(app, email);

    expect(known.status).toBe(200);
    expect(known.body).toEqual({ status: 'ok' });
    expect(other.status).toBe(known.status);
    expect(other.body).toEqual(known.body);
    expect(emailsTo(app, unknown)).toEqual([]);
  });

  it('keeps the secret out of the database', async () => {
    const { email } = await newMember(app);
    const token = await askForLink(email);

    const rows = await app.db.select().from(verification);

    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it('refuses a robot', async () => {
    const response = await requestReset(app.visitor(), {
      email: newEmail(),
      captchaToken: ROBOT_TOKEN,
    });

    expect(response.body).toMatchObject({ status: 403, code: 'CAPTCHA_FAILED' });
  });

  it('allows 5 an hour per email, whether or not it has an account', async () => {
    const { email } = await newMember(app);

    for (const address of [email, newEmail()]) {
      const statuses: number[] = [];
      for (let tries = 0; tries < 6; tries++) {
        statuses.push((await requestReset(app.visitor(), { email: address })).status);
      }

      expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    }
  });

  it('allows 20 an hour per network', async () => {
    const visitor = app.visitor('203.0.113.20');
    const statuses: number[] = [];

    for (let tries = 0; tries < 21; tries++) {
      statuses.push((await requestReset(visitor, { email: newEmail() })).status);
    }

    expect(statuses).toEqual([...Array<number>(20).fill(200), 429]);
  });
});

describe('choosing a new password with the link', () => {
  it('replaces the old password, and signs out every browser at once', async () => {
    const { visitor: laptop, email } = await newMember(app);
    const phone = app.visitor();
    await signIn(phone, { email });
    const token = await askForLink(email);

    const response = await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['set-cookie']).toBeUndefined();
    expect((await laptop.get('/api/v1/me')).status).toBe(401);
    expect((await phone.get('/api/v1/me')).status).toBe(401);
    expect((await signIn(app.visitor(), { email })).status).toBe(401);
    expect((await signIn(phone, { email, password: NEW_PASSWORD })).status).toBe(200);
    expect((await phone.get('/api/v1/me')).status).toBe(200);
  });

  it('tells the owner by email', async () => {
    const { email } = await newMember(app);
    const token = await askForLink(email);

    await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    await vi.waitFor(() => {
      expect(emailsTo(app, email, 'password-changed')).toHaveLength(1);
    });
  });

  it('works once, and ends the other links that were sent', async () => {
    const { email } = await newMember(app);
    const older = await askForLink(email);
    const newer = await askForLink(email, 2);

    await resetPassword(app.visitor(), { token: newer, newPassword: NEW_PASSWORD });
    const again = await resetPassword(app.visitor(), {
      token: newer,
      newPassword: 'another one entirely',
    });
    const withOlder = await resetPassword(app.visitor(), {
      token: older,
      newPassword: 'another one entirely',
    });

    expect(again.body).toMatchObject({ status: 400, code: 'INVALID_RESET_LINK' });
    expect(withOlder.body).toMatchObject({ status: 400, code: 'INVALID_RESET_LINK' });
    expect((await signIn(app.visitor(), { email, password: NEW_PASSWORD })).status).toBe(200);
  });

  it('works for one hour', async () => {
    const { email } = await newMember(app);
    const token = await askForLink(email);
    const { id } = await accountOf(email);
    const [link] = await app.db.select().from(verification).where(eq(verification.value, id));
    const minutes = ((link?.expiresAt.getTime() ?? 0) - Date.now()) / 60_000;
    await app.db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verification.value, id));

    const response = await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    expect(minutes).toBeGreaterThan(59);
    expect(minutes).toBeLessThanOrEqual(60);
    expect(response.body).toMatchObject({ status: 400, code: 'INVALID_RESET_LINK' });
    expect((await signIn(app.visitor(), { email })).status).toBe(200);
  });

  it('refuses a leaked password, and the link still works for a better one', async () => {
    const { email } = await newMember(app);
    const token = await askForLink(email);

    const leaked = await resetPassword(app.visitor(), { token, newPassword: LEAKED_PASSWORD });
    const better = await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    expect(leaked.body).toMatchObject({ status: 422, code: 'PASSWORD_COMPROMISED' });
    expect(better.status).toBe(200);
  });

  it('gives a password to an account that only had Google', async () => {
    const { email } = await newMember(app);
    const { id } = await accountOf(email);
    await app.db
      .update(account)
      .set({ providerId: 'google', accountId: 'google-1', password: null })
      .where(eq(account.userId, id));
    const token = await askForLink(email);

    await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    const visitor = app.visitor();
    expect((await signIn(visitor, { email, password: NEW_PASSWORD })).status).toBe(200);
    expect((await visitor.get('/api/v1/me/sign-in-methods')).body).toEqual({
      password: true,
      google: true,
    });
  });

  it('also confirms the email: only its owner could have the link', async () => {
    const visitor = app.visitor();
    const email = newEmail();
    await giveConsent(visitor, app.termsTextId);
    await signUp(visitor, { email });
    const token = await askForLink(email);
    const before = await accountOf(email);

    await resetPassword(app.visitor(), { token, newPassword: NEW_PASSWORD });

    expect(before.emailVerified).toBe(false);
    expect((await signIn(app.visitor(), { email, password: NEW_PASSWORD })).status).toBe(200);
  });

  it('allows 20 tries per network in 15 minutes', async () => {
    const visitor = app.visitor('203.0.113.21');
    const statuses: number[] = [];

    for (let tries = 0; tries < 21; tries++) {
      const body = { token: `made-up-${String(tries)}`, newPassword: NEW_PASSWORD };
      statuses.push((await resetPassword(visitor, body)).status);
    }

    expect(statuses).toEqual([...Array<number>(20).fill(400), 429]);
  });
});
