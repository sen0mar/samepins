import { ROLES, seedSampleGuide } from '@samepins/db';
import type { TestApp } from './sign-in-app';

export const SAMPLE_CODE = 'SampLeLsbn';

/** Puts the sample guide on sale; its seller can be paid. */
export const addSampleGuide = ({ database }: TestApp) =>
  seedSampleGuide(database.urlFor(ROLES.owner), { stripeAccountId: 'acct_sample' });

/** Changes the sample guide, as the owner of the tables. */
export const changeSampleGuide = ({ database }: TestApp, change: string) =>
  database.query(ROLES.owner, `UPDATE app.guides SET ${change} WHERE code = '${SAMPLE_CODE}'`);
