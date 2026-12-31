import type { LegalText, Me } from '@samepins/shared';
import { expect, it } from 'vitest';
import type { GuideOnSale } from '../guides';
import type { PurchaseRow } from '../purchases';
import type { Till } from '../sellers';
import { createViewerService } from './viewer.service';

const guide = { id: 'guide', seller: { id: 'seller' }, isDemo: false } as GuideOnSale;
const till = { accountId: 'acct_1', livemode: true } as Till;
const waiver = { id: 'text', body: 'I agree.' } as LegalText;

const viewers = createViewerService({
  guides: { findOnSale: () => Promise.resolve(guide) },
  sellers: { tillOf: () => Promise.resolve(till), isLive: () => true },
  profiles: { residenceOf: () => Promise.resolve('FR') },
  // Only a test purchase, from before the launch.
  purchases: {
    current: ({ livemode }) =>
      Promise.resolve(livemode ? undefined : ({ status: 'paid' } as PurchaseRow)),
  },
  legal: { current: () => Promise.resolve(waiver) },
  devViewerCountry: 'FR',
});

const lookAs = (id: string, country: string | undefined) =>
  viewers.viewerOf(
    'code',
    { user: { id, isDemo: false } as Me, isSuspended: false, country },
    'en',
  );

it('tells a seller that the guide is theirs', async () => {
  expect(await lookAs('seller', 'FR')).toEqual({
    owned: false,
    isOwnGuide: true,
    canBuy: false,
    blockReason: 'own_guide',
    waiverTextId: 'text',
    waiverText: 'I agree.',
    isTest: false,
  });
});

it('does not count a test purchase once the money is real', async () => {
  expect(await lookAs('buyer', 'FR')).toMatchObject({ owned: false, canBuy: true });
});

it('uses the country of the settings on a laptop, where CloudFront says none', async () => {
  expect(await lookAs('buyer', undefined)).toMatchObject({ canBuy: true, blockReason: null });
});
