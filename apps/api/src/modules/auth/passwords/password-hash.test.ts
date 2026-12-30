import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password-hash';

describe('a stored password', () => {
  it('is an Argon2id hash that carries its own settings', async () => {
    const hash = await hashPassword('three pins and a map');

    expect(hash).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/,
    );
  });

  it('differs each time, so two people with one password do not show', async () => {
    expect(await hashPassword('three pins and a map')).not.toBe(
      await hashPassword('three pins and a map'),
    );
  });

  it('matches only the same password', async () => {
    const hash = await hashPassword('three pins and a map');

    await expect(verifyPassword({ hash, password: 'three pins and a map' })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: 'three pins and a mop' })).resolves.toBe(false);
  });

  it('matches however the keyboard writes an accent', async () => {
    const hash = await hashPassword('caf\u00e9 in kyoto');

    await expect(verifyPassword({ hash, password: 'cafe\u0301 in kyoto' })).resolves.toBe(true);
  });

  // From the tests of the reference implementation (github.com/P-H-C/phc-winner-argon2, test.c).
  it('of another program, with other settings, is read too', async () => {
    const hash =
      '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc';

    await expect(verifyPassword({ hash, password: 'password' })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: 'Password' })).resolves.toBe(false);
  });

  it('that is no hash at all matches nothing', async () => {
    await expect(verifyPassword({ hash: 'plain', password: 'plain' })).resolves.toBe(false);
  });
});
