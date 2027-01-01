import { expect, test, type Page } from '@playwright/test';
import { SAMPLE_DAYS, SAMPLE_GUIDE } from '@samepins/db/sample-guide';
import { randomUUID } from 'node:crypto';
import { emailedCode } from './mailbox';
import { payAtStripe } from './payment';

// The whole first slice, as a buyer lives it: real pages, API and database, in the same images as in
// prod (deploy/e2e/compose.yaml). With the fake Stripe on every PR, with the real one every night.
const [hidden] = SAMPLE_DAYS.flatMap(({ stops }, index) =>
  stops.filter((stop) => !stop.isPreview).map((stop) => ({ ...stop, day: index + 1 })),
);

test('a visitor creates an account, buys a guide and reads what was hidden', async ({ page }) => {
  if (!hidden) throw new Error('The sample guide hides no stop');

  await test.step('the public page hides a stop', async () => {
    await page.goto(`/g/${SAMPLE_GUIDE.code}`);

    await expect(page.getByRole('heading', { level: 1, name: SAMPLE_GUIDE.title })).toBeVisible();
    await expect(page.getByText(hidden.name)).toHaveCount(0);
  });

  await test.step('buying asks for an account, and comes back to the guide', async () => {
    await page.getByRole('button', { name: /^Buy/ }).first().click();
    await page.getByRole('link', { name: 'Sign in to buy' }).click();
    await createAccount(page);

    await expect(page.getByRole('dialog', { name: 'Buy this guide' })).toBeVisible();
  });

  await test.step('the buyer pays at Stripe', async () => {
    await page.getByLabel('Country you live in').selectOption('FR');
    await page.getByRole('dialog').getByRole('checkbox').check();

    await payAtStripe(page, {
      priceCents: SAMPLE_GUIDE.priceCents,
      leave: () => page.getByRole('button', { name: 'Pay securely with Stripe' }).click(),
    });
  });

  await test.step('the reader opens with the stop that was hidden', async () => {
    await expect(page).toHaveURL(new RegExp(`/library/g/${SAMPLE_GUIDE.code}/.*purchase=`));
    await expect(page.getByText('Payment confirmed: this guide is yours')).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole('tab', { name: `Day ${String(hidden.day)}` }).click();
    await expect(page.getByRole('heading', { name: hidden.name })).toBeVisible();
    await expect(page.getByText(hidden.notes)).toBeVisible();
  });
});

async function createAccount(page: Page): Promise<void> {
  const email = `robot-${randomUUID()}@example.com`;
  const password = randomUUID();

  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Name').fill('Robot');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('checkbox', { name: /15 or older/ }).check();
  await page.getByRole('button', { name: 'Create account' }).click();

  await page.getByLabel('6-digit code').fill(await emailedCode(email));
  await page.getByRole('button', { name: 'Confirm' }).click();
}
