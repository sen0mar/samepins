import type { GuideViewer } from '@samepins/shared';

/** What the API says to someone who can buy a guide. */
export const guideViewer = (change: Partial<GuideViewer> = {}): GuideViewer => ({
  owned: false,
  isOwnGuide: false,
  canBuy: true,
  blockReason: null,
  waiverTextId: '019a0000-0000-7000-8000-0000000000aa',
  waiverText: 'I want immediate access and lose my right of withdrawal.',
  isTest: true,
  ...change,
});

/** The same for someone who can't, or not yet. */
export const refusedViewer = (blockReason: GuideViewer['blockReason']) =>
  guideViewer({ canBuy: false, blockReason, owned: blockReason === 'owned' });
