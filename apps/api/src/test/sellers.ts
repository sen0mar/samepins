import { ROLES } from '@samepins/db';
import type { Language, LegalText, SellerStatus } from '@samepins/shared';
import { newMember, type TestApp, type Visitor } from './sign-in-app';

export const agreementId = async (visitor: Visitor, locale: Language = 'en') => {
  const response = await visitor.get(`/api/v1/public/legal/seller_agreement?locale=${locale}`);

  return (response.body as LegalText).id;
};

export const startSelling = async (visitor: Visitor, change: Record<string, unknown> = {}) =>
  visitor.post('/api/v1/seller').send({
    sellerType: 'private',
    country: 'FR',
    agreementTextId: await agreementId(visitor),
    locale: 'en',
    ...change,
  });

export const statusOf = async (visitor: Visitor) =>
  (await visitor.get('/api/v1/seller')).body as SellerStatus;

export async function newAdult(app: TestApp) {
  const member = await newMember(app);
  await member.visitor.put('/api/v1/me/birth-date').send({ birthDate: '1990-05-17' });

  return member;
}

/** Someone who has accepted the agreement and has a Stripe account, not finished yet. */
export async function newSeller(app: TestApp) {
  const member = await newAdult(app);
  await startSelling(member.visitor);
  const { id } = (await member.visitor.get('/api/v1/me')).body as { id: string };

  const [row] = await app.database.query<{ stripe_account_id: string }>(
    ROLES.app,
    'SELECT stripe_account_id FROM app.seller_accounts WHERE user_id = $1',
    [id],
  );

  return { ...member, userId: id, accountId: row?.stripe_account_id ?? '' };
}
