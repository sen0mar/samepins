import { describe, expect, it } from 'vitest';
import { GUIDE_PRICE_CENTS } from '../constants/guides';
import { COMMISSION_RATE_BP, computeSaleSplit } from './sale-split';

const split = (priceCents: number, vatRateBp = 0) =>
  computeSaleSplit({ priceCents, vatRateBp, commissionRateBp: COMMISSION_RATE_BP });

describe('a sale without VAT', () => {
  it.each([
    [500, 100],
    [800, 160],
    [1500, 300],
    [5000, 1000],
  ])('of %i cents leaves us 20%%: %i cents', (priceCents, ours) => {
    expect(split(priceCents)).toEqual({
      netCents: priceCents,
      vatCents: 0,
      commissionCents: ours,
      applicationFeeCents: ours,
      sellerCents: priceCents - ours,
    });
  });
});

describe('a sale with VAT', () => {
  // The table of docs/payments-legal/money.md, before Stripe's fee.
  it.each([
    [500, 83, 83],
    [800, 133, 133],
    [1500, 250, 250],
    [5000, 833, 833],
  ])('of %i cents in France: %i of VAT, %i for us', (priceCents, vatCents, commissionCents) => {
    expect(split(priceCents, 2000)).toMatchObject({
      vatCents,
      commissionCents,
      applicationFeeCents: vatCents + commissionCents,
    });
  });

  it('takes a rate with half a percent', () => {
    // 800 / 1.255 = 637.45; 20% of 637 = 127.4
    expect(split(800, 2550)).toMatchObject({ netCents: 637, vatCents: 163, commissionCents: 127 });
  });

  it('rounds half a cent up', () => {
    // 903 / 1.2 = 752.5
    expect(split(903, 2000).netCents).toBe(753);
  });
});

it('adds up to the cent, for every price and every rate up to 30%', () => {
  const { min, max, step }: Record<'min' | 'max' | 'step', number> = GUIDE_PRICE_CENTS;
  const wrong: unknown[] = [];

  for (let priceCents = min; priceCents <= max; priceCents += step) {
    for (let vatRateBp = 0; vatRateBp <= 3000; vatRateBp += 50) {
      const parts = split(priceCents, vatRateBp);
      const { netCents, vatCents, commissionCents, applicationFeeCents, sellerCents } = parts;

      const isWhole = Object.values(parts).every((cents) => Number.isInteger(cents) && cents >= 0);
      const addsUp =
        netCents + vatCents === priceCents &&
        commissionCents + vatCents === applicationFeeCents &&
        applicationFeeCents + sellerCents === priceCents;

      if (!isWhole || !addsUp) wrong.push({ priceCents, vatRateBp, ...parts });
    }
  }

  expect(wrong).toEqual([]);
});
