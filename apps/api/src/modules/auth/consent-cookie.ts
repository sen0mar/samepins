import { languageSchema } from '@samepins/shared';
import { parseCookies } from 'better-auth/cookies';
import type { CookieOptions } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Consent } from '../profiles';

const HOUR_MS = 60 * 60 * 1000;

const contentSchema = z.object({
  termsTextId: z.uuid(),
  locale: languageSchema,
  acceptedAt: z.number().int(),
});

/**
 * "I'm 15 or older and accept the Terms", kept by the browser from the tick until the account
 * exists. Signed, so nobody can make one up; it counts for an hour.
 */
export interface ConsentCookie {
  name: string;
  options: CookieOptions;
  seal: (consent: Consent) => string;
  read: (headers: Headers) => Consent | undefined;
}

export interface ConsentCookieDeps {
  secret: string;
  /** Sent over HTTPS only. */
  secure: boolean;
}

export function createConsentCookie({ secret, secure }: ConsentCookieDeps): ConsentCookie {
  const name = `${secure ? '__Secure-' : ''}samepins.consent`;
  const sign = (content: string) =>
    createHmac('sha256', secret).update(`signup-consent\n${content}`).digest('base64url');

  return {
    name,
    options: { httpOnly: true, secure, sameSite: 'lax', path: '/api', maxAge: HOUR_MS },

    seal: ({ acceptedAt, ...consent }) => {
      const json = JSON.stringify({ ...consent, acceptedAt: acceptedAt.getTime() });
      const content = Buffer.from(json).toString('base64url');

      return `${content}.${sign(content)}`;
    },

    read: (headers) => {
      const value = parseCookies(headers.get('cookie') ?? '').get(name);
      const [content = '', signature = ''] = value?.split('.') ?? [];
      if (!content || !isSame(signature, sign(content))) return undefined;

      const json = Buffer.from(content, 'base64url').toString();
      const { acceptedAt, ...consent } = contentSchema.parse(JSON.parse(json));
      if (Date.now() - acceptedAt > HOUR_MS) return undefined;

      return { ...consent, acceptedAt: new Date(acceptedAt) };
    },
  };
}

function isSame(given: string, expected: string): boolean {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];

  return a.length === b.length && timingSafeEqual(a, b);
}
