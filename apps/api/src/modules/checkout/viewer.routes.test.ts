import { ROLES } from '@samepins/db';
import type { GuideViewer } from '@samepins/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buy, memberWith, newBuyer, newOwner, viewerOf } from '../../test/checkout';
import { addSampleGuide, changeSampleGuide } from '../../test/sample-guide';
import { startTestApp, type TestApp } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

const blocked = (blockReason: GuideViewer['blockReason']) => ({
  owned: false,
  isOwnGuide: false,
  canBuy: false,
  blockReason,
});

const residentOf = async (country: string) =>
  (await memberWith(app, `residence_country = '${country}'`)).visitor;

it('lets someone buy who lives in the EU and is there', async () => {
  expect(await viewerOf(await residentOf('IT'))).toMatchObject({
    owned: false,
    isOwnGuide: false,
    canBuy: true,
    blockReason: null,
    isTest: true,
  });
});

it('shows the words a buyer agrees to, in their language', async () => {
  const [en, fr] = [await viewerOf(app.visitor()), await viewerOf(app.visitor(), { locale: 'fr' })];

  expect(en.waiverText).toContain('I lose my 14-day right of withdrawal');
  expect(fr.waiverText).toContain('perdre mon droit de rétractation de 14 jours');
  expect(fr.waiverTextId).not.toBe(en.waiverTextId);
});

describe('someone who is not signed in', () => {
  it('is asked to sign in', async () => {
    expect(await viewerOf(app.visitor())).toMatchObject(blocked('sign_in'));
  });

  it.each(['US', 'GB', 'CH', null])(
    'hears first that we only sell in the EU: %s',
    async (country) => {
      expect(await viewerOf(app.visitor(), { country })).toMatchObject(blocked('not_eu_location'));
    },
  );
});

describe('someone who is signed in', () => {
  it.each([
    ['residence_missing', "handle = 'nobody_1'"],
    ['not_eu_residence', "residence_country = 'US'"],
    ['demo_real_guide', "is_demo = true, demo_expires_at = now() + interval '1 day'"],
    ['suspended', "suspended_at = now(), residence_country = 'IT'"],
  ] as const)('cannot buy: %s', async (reason, change) => {
    const { visitor } = await memberWith(app, change);

    expect(await viewerOf(visitor)).toMatchObject(blocked(reason));
  });

  it('must be 18 for a guide with places for adults', async () => {
    const young = await residentOf('IT');
    const adult = await memberWith(app, "residence_country = 'IT', birth_date = '1990-05-17'");
    await changeSampleGuide(app, 'is_adult = true');

    const answers = [await viewerOf(young), await viewerOf(adult.visitor)];
    await changeSampleGuide(app, 'is_adult = false');

    expect(answers.map(({ blockReason }) => blockReason)).toEqual(['age_needed', null]);
  });

  it('owns the guide once it is paid, wherever they are', async () => {
    const { visitor } = await newOwner(app);

    expect(await viewerOf(visitor, { country: 'US' })).toMatchObject({
      owned: true,
      canBuy: false,
      blockReason: 'owned',
    });
  });

  it('can still buy after going to pay and coming back', async () => {
    const { visitor } = await newBuyer(app);
    await buy(visitor);

    expect(await viewerOf(visitor)).toMatchObject({ owned: false, canBuy: true });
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

  expect(answer).toMatchObject(blocked('seller_unavailable'));
});

it('answers 404 for a guide that does not exist', async () => {
  const response = await app.visitor().get('/api/v1/guides/abcdefghij/viewer');

  expect(response.body).toMatchObject({ status: 404 });
});
