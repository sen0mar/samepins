/** The texts people agree to or are shown, kept word for word (docs/database/tables-buying.md). */
export const LEGAL_TEXT_KINDS = [
  'withdrawal_waiver',
  'terms',
  'seller_agreement',
  'privacy',
] as const;

export type LegalTextKind = (typeof LEGAL_TEXT_KINDS)[number];
