import { ONBOARDING_STATUSES, SELLER_COUNTRIES, SELLER_TYPES } from '../constants/sellers';
import { languageSchema } from '../schemas/language';
import { z } from '../zod';
import { defineContract } from './contract';

const sellerStatusSchema = z
  .object({
    /** Stripe's test mode: no real money moves. */
    isTest: z.boolean(),
    /** Null until the person starts selling. */
    account: z
      .object({
        onboardingStatus: z.enum(ONBOARDING_STATUSES),
        chargesEnabled: z.boolean(),
        payoutsEnabled: z.boolean(),
      })
      .nullable(),
  })
  .meta({ id: 'SellerStatus' });

export type SellerStatus = z.infer<typeof sellerStatusSchema>;

/** Stripe's own page, where the seller goes on. It works once, for a few minutes. */
const onboardingLinkSchema = z.object({ onboardingUrl: z.url() }).meta({ id: 'OnboardingLink' });

export const getSeller = defineContract({
  method: 'get',
  path: '/api/v1/seller',
  auth: 'user',
  summary: 'How far you are with selling',
  response: sellerStatusSchema,
});

export const startSelling = defineContract({
  method: 'post',
  path: '/api/v1/seller',
  auth: 'user',
  summary: 'Accept the seller agreement and open a Stripe account',
  body: z.object({
    sellerType: z.enum(SELLER_TYPES),
    /** Where they live. Stripe opens the account for that country, and it never changes. */
    country: z.enum(SELLER_COUNTRIES),
    agreementTextId: z.uuid(),
    /** The language of the page to come back to. */
    locale: languageSchema,
  }),
  response: onboardingLinkSchema,
});

export const createOnboardingLink = defineContract({
  method: 'post',
  path: '/api/v1/seller/onboarding-link',
  auth: 'user',
  summary: 'Go on where you stopped at Stripe',
  body: z.object({ locale: languageSchema }),
  response: onboardingLinkSchema,
});
