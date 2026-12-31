import { ROLES } from '@samepins/db';
import type { GuideViewer } from '@samepins/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addSampleGuide, changeSampleGuide, SAMPLE_CODE } from '../../test/sample-guide';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

const viewerOf = async (visitor: Visitor, country: string | null = 'FR') => {
  const request = visitor.get(`/api/v1/guides/${SAMPLE_CODE}/viewer`);
  if (country) void request.set('CloudFront-Viewer-Country', country);

  return (await request).body as GuideViewer;
};

/** Someone signed in, with these things about them. */
async function memberWith(change: string): Promise<Visitor> {
  const { visitor, email } = await newMember(app);
  await app.database.query(
    ROLES.owner,
    `UPDATE app.profiles SET ${change}
     WHERE user_id = (SELECT id FROM auth."user" WHERE email = $1)`,
    [email],
  );

  return visitor;
}

const blocked = (blockReason: string) => ({ isOwnGuide: false, canBuy: false, blockReason });

it('lets someone buy who lives in the EU and is there', async () => {
  const visitor = await memberWith("residence_country = 'IT'");

  expect(await viewerOf(visitor)).toEqual({ isOwnGuide: false, canBuy: true, blockReason: null });
});

describe('someone who is not signed in', () => {
  it('is asked to sign in', async () => {
    expect(await viewerOf(app.visitor())).toEqual(blocked('sign_in'));
  });

  it.each(['US', 'GB', 'CH', null])('hears first that we only sell in the EU: %s', async (from) => {
    expect(await viewerOf(app.visitor(), from)).toEqual(blocked('not_eu_location'));
  });
});

describe('someone who is signed in', () => {
  it.each([
    ['residence_missing', "handle = 'nobody_1'"],
    ['not_eu_residence', "residence_country = 'US'"],
    ['demo_real_guide', "is_demo = true, demo_expires_at = now() + interval '1 day'"],
    ['suspended', "suspended_at = now(), residence_country = 'IT'"],
  ])('cannot buy: %s', async (reason, change) => {
    expect(await viewerOf(await memberWith(change))).toEqual(blocked(reason));
  });

  it('must be 18 for a guide with places for adults', async () => {
    const young = await memberWith("residence_country = 'IT'");
    const adult = await memberWith("residence_country = 'IT', birth_date = '1990-05-17'");
    await changeSampleGuide(app, 'is_adult = true');

    const answers = [await viewerOf(young), await viewerOf(adult)];
    await changeSampleGuide(app, 'is_adult = false');

    expect(answers.map(({ blockReason }) => blockReason)).toEqual(['age_needed', null]);
  });
});

it('says when the seller cannot be paid', async () => {
  const setPaid = (isPaid: boolean) =>
    app.database.query(ROLES.owner, 'UPDATE app.seller_accounts SET charges_enabled = $1', [
      isPaid,
    ]);

  await setPaid(false);
  const answer = await viewerOf(app.visitor());
  await setPaid(true);

  expect(answer).toEqual(blocked('seller_unavailable'));
});

it('answers 404 for a guide that does not exist', async () => {
  const response = await app.visitor().get('/api/v1/guides/abcdefghij/viewer');

  expect(response.body).toMatchObject({ status: 404 });
});
