import type { LegalTextKind } from '@samepins/shared';

/** The texts with a page of their own; the others are shown where people agree to them. */
const PUBLIC_LEGAL_KINDS = ['terms', 'privacy'] as const satisfies readonly LegalTextKind[];

export type PublicLegalKind = (typeof PUBLIC_LEGAL_KINDS)[number];

export const isPublicLegalKind = (kind: string): kind is PublicLegalKind =>
  (PUBLIC_LEGAL_KINDS as readonly string[]).includes(kind);
