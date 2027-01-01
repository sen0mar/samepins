import type { FakeCheckout, FakeNewCheckout } from '../fake-stripe.ts';

/** Where a buyer pays. No card: the button is enough. */
export function paymentPage({ title, priceCents, cancelUrl }: FakeNewCheckout): string {
  return page(
    `<h1>${escaped(title)}</h1>
    <p>€${(priceCents / 100).toFixed(2)}</p>
    <form method="post"><button>Pay with the fake card</button></form>
    <p><a href="${escaped(cancelUrl)}">Back</a></p>`,
  );
}

export const closedPage = ({ status }: FakeCheckout) => page(`<h1>This page is ${status}</h1>`);

const page = (content: string) =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>Fake Stripe</title>
  </head>
  <body>
    <p>A stand-in for Stripe's payment page, for tests only.</p>
    ${content}
  </body>
</html>`;

const escaped = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${String(character.charCodeAt(0))};`);
