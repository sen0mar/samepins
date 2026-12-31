import { generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createLinkSigner } from './link-signer';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const PHOTO = 'https://samepins.com/photos/a/screen.webp';
const expiresAt = new Date('2027-01-14T00:00:00.500Z');

/** What CloudFront does with a link. */
function isAccepted(link: string): boolean {
  const url = new URL(link);
  const { Expires, Signature = '' } = Object.fromEntries(url.searchParams);
  const policy = `{"Statement":[{"Resource":"${url.origin}${url.pathname}","Condition":{"DateLessThan":{"AWS:EpochTime":${Expires ?? ''}}}}]}`;
  const signature = Signature.replaceAll('-', '+').replaceAll('_', '=').replaceAll('~', '/');

  return verify('sha256', Buffer.from(policy), publicKey, Buffer.from(signature, 'base64'));
}

describe('a signed link', () => {
  const link = createLinkSigner({ id: 'K1EXAMPLE', privateKey })(PHOTO, expiresAt);

  it('says which key signed it, how, and until when it works', () => {
    const params = new URL(link).searchParams;

    expect(link.startsWith(`${PHOTO}?`)).toBe(true);
    expect(params.get('Key-Pair-Id')).toBe('K1EXAMPLE');
    expect(params.get('Hash-Algorithm')).toBe('SHA256');
    expect(params.get('Expires')).toBe('1799884800');
  });

  it('opens that photo, and no other, and not for longer', () => {
    expect(isAccepted(link)).toBe(true);
    expect(isAccepted(link.replace('/a/', '/b/'))).toBe(false);
    expect(isAccepted(link.replace('Expires=1799884800', 'Expires=1899884800'))).toBe(false);
  });

  it('has nothing in it that an address would change', () => {
    expect(link).not.toMatch(/[+ ]|Signature=[^&]*[=/]/);
  });
});
