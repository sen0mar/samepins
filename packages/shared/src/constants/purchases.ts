/** Where a purchase is in its life (docs/database/tables-buying.md "purchases"). */
export const PURCHASE_STATUSES = [
  'pending',
  'paid',
  'partially_refunded',
  'refunded',
  'charged_back',
  'expired',
] as const;

export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

/** With these, the guide is the buyer's. */
export const OWNED_STATUSES = [
  'paid',
  'partially_refunded',
] as const satisfies readonly PurchaseStatus[];

/**
 * How we stand with VAT (docs/payments-legal/money.md "VAT"). `franchise_en_base`: the French
 * exemption for small businesses, no VAT at all. `standard`: the rate of the buyer's country.
 */
export const VAT_SCHEMES = ['franchise_en_base', 'standard'] as const;

export type VatScheme = (typeof VAT_SCHEMES)[number];
