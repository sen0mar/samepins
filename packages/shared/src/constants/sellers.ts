import { EU_COUNTRIES } from './countries';

/** Who sells: a private person or a company. Only private people for now (docs/product/selling.md). */
export const SELLER_TYPES = ['private', 'business'] as const;

export type SellerType = (typeof SELLER_TYPES)[number];

/**
 * How far a seller is with Stripe. `pending`: Stripe is checking. `action_needed`: Stripe waits for
 * the seller.
 */
export const ONBOARDING_STATUSES = ['not_started', 'pending', 'action_needed', 'complete'] as const;

export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number];

/**
 * Where a seller can live: the European Economic Area (docs/payments-legal/overview.md), less
 * Iceland, where Stripe opens no accounts (stripe.com/global, checked 31 Dec 2026).
 */
export const SELLER_COUNTRIES = [...EU_COUNTRIES, 'LI', 'NO'] as const;

export type SellerCountry = (typeof SELLER_COUNTRIES)[number];
