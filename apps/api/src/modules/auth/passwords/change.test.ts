import { session } from '@samepins/db';
import { LEAKED_PASSWORD } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  changePassword,
  emailsTo,
  newestResetToken,
  newMember,
  requestReset,
  resetPassword,
  signIn,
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

describe('changing the password', () => {
  it('keeps this browser signed in, and signs out every other one at once', async () => {
    const { visitor: laptop, email } = await newMember(app);
    const phone = app.visitor();
    await signIn(phone, { email });

    const response = await changePassword(laptop, { newPassword: NEW_PASSWORD });

    expect(response.body).toEqual({ status: 'ok' });
    expect((await laptop.get('/api/v1/me')).status).toBe(200);
    expect((await phone.get('/api/v1/me')).status).toBe(401);
    expect((await signIn(app.visitor(), { email })).status).toBe(401);
    expect((await signIn(app.visitor(), { email, password: NEW_PASSWORD })).status).toBe(200);
  });

  it('gives this browser a new session: a copy of its old cookies is worth nothing', async () => {
    const { email } = await newMember(app);
    const visitor = app.visitor();
    const signedIn = await signIn(visitor, { email });
    const copied = signedIn.get('Set-Cookie')?.map((cookie) => cookie.split(';')[0]) ?? [];
    const withCopy = () => app.visitor().get('/api/v1/me').set('Cookie', copied.join('; '));

    const before = await withCopy();
    await changePassword(visitor, { newPassword: NEW_PASSWORD });
    const after = await withCopy();

    expect(before.status).toBe(200);
    expect(after.status).toBe(401);
  });

  it('tells the owner by email, and ends the reset links that were sent', async () => {
    const { visitor, email } = await newMember(app);
    await requestReset(app.visitor(), { email });
    const token = await newestResetToken(app, email);

    await changePassword(visitor, { newPassword: NEW_PASSWORD });
    const reset = await resetPassword(app.visitor(), { token, newPassword: 'yet another one' });

    expect(reset.body).toMatchObject({ status: 400, code: 'INVALID_RESET_LINK' });
    await vi.waitFor(() => {
      expect(emailsTo(app, email, 'password-changed')).toHaveLength(1);
    });
  });

  it('refuses a wrong current password without signing anybody out', async () => {
    const { visitor, email } = await newMember(app);

    const response = await changePassword(visitor, {
      currentPassword: 'not the password',
      newPassword: NEW_PASSWORD,
    });

    expect(response.body).toMatchObject({ status: 400, code: 'WRONG_PASSWORD' });
    expect((await visitor.get('/api/v1/me')).status).toBe(200);
    expect((await signIn(app.visitor(), { email })).status).toBe(200);
    expect(emailsTo(app, email, 'password-changed')).toEqual([]);
  });

  it('refuses a leaked password', async () => {
    const { visitor } = await newMember(app);

    const response = await changePassword(visitor, { newPassword: LEAKED_PASSWORD });

    expect(response.body).toMatchObject({ status: 422, code: 'PASSWORD_COMPROMISED' });
  });

  it('is only for someone signed in, and asks the database, not only the cookie', async () => {
    const { visitor } = await newMember(app);
    await app.db.delete(session);

    const visitorAnswer = await changePassword(app.visitor(), { newPassword: NEW_PASSWORD });
    const endedAnswer = await changePassword(visitor, { newPassword: NEW_PASSWORD });

    expect(visitorAnswer.body).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(endedAnswer.body).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
  });

  it('allows 5 tries per person in 15 minutes', async () => {
    const { visitor } = await newMember(app);
    const statuses: number[] = [];

    for (let tries = 0; tries < 6; tries++) {
      const body = { currentPassword: 'not the password', newPassword: NEW_PASSWORD };
      statuses.push((await changePassword(visitor, body)).status);
    }

    expect(statuses).toEqual([400, 400, 400, 400, 400, 429]);
  });
});

describe('the ways to sign in', () => {
  it('are told to the person only', async () => {
    const { visitor } = await newMember(app);

    const mine = await visitor.get('/api/v1/me/sign-in-methods');
    const nobody = await app.visitor().get('/api/v1/me/sign-in-methods');

    expect(mine.body).toEqual({ password: true, google: false });
    expect(nobody.status).toBe(401);
  });
});
