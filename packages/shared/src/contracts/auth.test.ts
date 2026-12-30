import { describe, expect, it } from 'vitest';
import { changePassword, resetPassword, signIn, signUp, verifyEmail } from './auth';

const NEW_ACCOUNT = {
  name: ' Ana ',
  email: ' Ana@Example.com ',
  password: 'three pins and a map',
  captchaToken: 'token',
};

describe('sign-up', () => {
  it('cleans the name and the email, and leaves the password exactly as typed', () => {
    const password = '  spaces are allowed 🗺️ ';

    expect(signUp.body.parse({ ...NEW_ACCOUNT, password })).toMatchObject({
      name: 'Ana',
      email: 'ana@example.com',
      password,
    });
  });

  it.each([
    ['a password of 11 characters', { password: 'a'.repeat(11) }],
    ['a password of 129 characters', { password: 'a'.repeat(129) }],
    ['an empty name', { name: '   ' }],
    ['a name of 61 characters', { name: 'a'.repeat(61) }],
    ['something that is no email', { email: 'ana' }],
    ['no proof of being human', { captchaToken: '' }],
  ])('refuses %s', (_what, change) => {
    expect(signUp.body.safeParse({ ...NEW_ACCOUNT, ...change }).success).toBe(false);
  });
});

describe('sign-in', () => {
  it('takes a password shorter than the rules for new ones: the answer must not explain them', () => {
    const body = { email: 'ana@example.com', password: 'short', captchaToken: 'token' };

    expect(signIn.body.safeParse(body).success).toBe(true);
  });
});

describe('the emailed code', () => {
  it.each(['12345', '1234567', '12345a', ''])('is six digits, not "%s"', (code) => {
    const body = { email: 'ana@example.com', password: 'three pins and a map', code };

    expect(verifyEmail.body.safeParse(body).success).toBe(false);
  });
});

describe('a new password', () => {
  it.each([
    ['reset', resetPassword.body, { token: 'token' }],
    ['change', changePassword.body, { currentPassword: 'short' }],
  ])('follows the rules of sign-up on %s', (_what, body, rest) => {
    const accepts = (newPassword: string) => body.safeParse({ ...rest, newPassword }).success;

    expect(accepts('three pins and a map')).toBe(true);
    expect(accepts('a'.repeat(11))).toBe(false);
    expect(accepts('a'.repeat(129))).toBe(false);
  });
});
