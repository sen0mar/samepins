import type { Me } from '@samepins/shared';
import { expect, it } from 'vitest';
import type { GuideOnSale } from '../guides';
import { createViewerService } from './viewer.service';

const guide = { seller: { id: 'seller' }, isDemo: false, isAdult: false } as GuideOnSale;

const viewers = createViewerService({
  guides: { findOnSale: () => Promise.resolve(guide) },
  sellers: { canBePaid: () => Promise.resolve(true) },
  profiles: { residenceOf: () => Promise.resolve('FR') },
  devViewerCountry: 'FR',
});

it('tells a seller that the guide is theirs', async () => {
  const user = { id: 'seller', isDemo: false } as Me;

  expect(await viewers.viewerOf('code', { user, isSuspended: false, country: 'FR' })).toEqual({
    isOwnGuide: true,
    canBuy: false,
    blockReason: 'own_guide',
  });
});

it('uses the country of the settings on a laptop, where CloudFront says none', async () => {
  const user = { id: 'buyer', isDemo: false } as Me;

  expect(await viewers.viewerOf('code', { user, isSuspended: false, country: undefined })).toEqual({
    isOwnGuide: false,
    canBuy: true,
    blockReason: null,
  });
});
