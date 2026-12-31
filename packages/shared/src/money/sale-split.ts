/** Rates are in basis points: 2000 is 20%. */
const ONE = 10_000;

/** What we keep of the price without VAT (docs/product/rules.md "Pricing and money"). */
export const COMMISSION_RATE_BP = 2000;

export interface SaleTerms {
  /** VAT included. */
  priceCents: number;
  vatRateBp: number;
  commissionRateBp: number;
}

export interface SaleSplit {
  /** The price without VAT. */
  netCents: number;
  vatCents: number;
  commissionCents: number;
  /** What Stripe sends us: our commission, and the VAT we pay on. */
  applicationFeeCents: number;
  /** The rest is the seller's, who pays Stripe's fee from it. */
  sellerCents: number;
}

/**
 * Who gets what of a sale, in whole cents (docs/backend/stripe.md "Checkout"). Half a cent rounds
 * up; the parts always add up to the price, because only two of them are rounded.
 */
export function computeSaleSplit({
  priceCents,
  vatRateBp,
  commissionRateBp,
}: SaleTerms): SaleSplit {
  const netCents = Math.round((priceCents * ONE) / (ONE + vatRateBp));
  const vatCents = priceCents - netCents;
  const commissionCents = Math.round((netCents * commissionRateBp) / ONE);
  const applicationFeeCents = commissionCents + vatCents;

  return {
    netCents,
    vatCents,
    commissionCents,
    applicationFeeCents,
    sellerCents: priceCents - applicationFeeCents,
  };
}
