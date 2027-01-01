# Backend: Stripe

## Stripe

**Setup:** two Stripe clients from config: **live** (real accounts) and **test** (~~demo only, chosen when `is_demo`~~ → demo accounts always, and everybody until launch; decided 30 Dec 2026). One setting, `STRIPE_MODE` (`stripe.mode` in the Helm values), says which mode normal accounts are in: `test` until launch (step 9.6), then `live`. Each seller account and purchase records its mode (`livemode`) and the app only counts those of the current one, so on the day of the switch test sellers and test sales stop counting, and sellers set up again. The Stripe values are optional: without them selling answers 503 and everything else works; a live key in test mode, or the reverse, is ignored with an error in the log. Webhook endpoints are **Connect** endpoints (events from connected accounts), one per mode, each with its own secret.

**Onboarding (F10):**
1. `POST /seller` checks 18+, stores the private/business declaration and the seller-agreement consent. At launch `sellerType = business` is refused with a "not available yet" problem (decided 20 Dec 2026).
2. ~~`stripe.accounts.create({ controller: { fees: { payer: 'account' }, losses: { payments: 'stripe' }, stripe_dashboard: { type: 'full' }, requirement_collection: 'stripe' }, capabilities: { card_payments, transfers }, metadata: { userId } })`~~ → **Accounts v2** (decided 30 Dec 2026: Stripe advises new platforms against v1): `stripe.v2.core.accounts.create` with the full dashboard, `fees_collector` and `losses_collector` = `stripe` (the same deal: the seller pays the fees, Stripe carries the losses), the `merchant` capability `card_payments`, and `identity.country` = the country the seller chose in our form (31 Dec 2026). Asking for a capability fixes an account's country, so it has to be said at creation, and Stripe's own list of allowed countries only covers sellers with the Express Dashboard: our form is what keeps sellers in the EEA (`SELLER_COUNTRIES` in `packages/shared`, without Iceland, where Stripe opens no accounts). We send no name or email of the seller: a French platform would need an account token for them, and Stripe asks the seller itself.
   **Public details** (decided 1 Jan 2027): the same call fills in what buyers see with Samepins' own (`PUBLIC_DETAILS` in `stripe-gateway.ts`, with the email and website from `OPERATOR` in `packages/shared`): business name "Samepins", statement name `SAMEPINS`, support email and website. Without them Stripe's payment page and receipts show a private seller's legal name and email. Tried in the sandbox, 1 Jan 2027:
   - The sign-up form keeps them, but it requires a **support phone**: it fills in the seller's own and shows it on receipts unless the seller turns that off. Stripe says bank statements always show it. Samepins has no number to give, so `/sell` tells sellers what to do. Adding a number of ours before launch stays possible.
   - The statement name and support details can only be set at creation: after the sign-up Stripe refuses our changes to them (the business name and website stay open to us). Sellers can still change them in their dashboard, and we don't overwrite their choices.
   - What a real bank prints can't be seen in a sandbox.
3. ~~`accountLinks.create({ type: 'account_onboarding', refresh_url, return_url })`~~ → `stripe.v2.core.accountLinks.create` → redirect. Both addresses are `/sell` in the seller's language: the page reads the status, and an expired link shows "Continue setup".
4. On return, `GET /seller` fetches the account fresh from Stripe; `account.updated` webhooks keep `charges_enabled`, `payouts_enabled` and `onboarding_status` in sync. **"Identity verified"** (Trusted badge) = `payouts_enabled` (Stripe has verified identity before paying out).
   **Status** (30 Dec 2026, `apps/api/src/integrations/stripe/seller-progress.ts`): `action_needed` = details not submitted, something due now, or refused by Stripe; `complete` = charges and payouts enabled; otherwise `pending`. Selling a guide needs only `charges_enabled` in the current mode.
5. The dashboard links to `https://dashboard.stripe.com` (login links only exist for Express accounts).

**Checkout (F07):**
- **Guards:** the checkout and `/guides/:code/viewer` share one function (`modules/checkout/viewer.service.ts`), so the page and the refusal always say the same. ~~In order: signed in and not suspended → guide published, seller `charges_enabled` → not own guide, not already owned → demo ↔ demo only → EU location + EU residence → 18+ age if needed~~ → The first that applies (31 Dec 2026): already owned → own guide → seller can't be paid in the current mode → not in the EU → suspended → not signed in → a demo account on a real guide → 18+ → residence outside the EU → residence unknown (the buyer may send it with the checkout). Then the waiver ticked with a **current waiver text** (any of the 4 languages: the one that was on the screen).
- **Money** (`computeSaleSplit` in `packages/shared`, integer cents, round half up): `net = round(price / (1 + rate))`, `vat = price − net` (0 under `franchise_en_base`), `commission = round(net × 20%)`, `application_fee = commission + vat`. The VAT scheme is a config value (`VAT_SCHEME`); rates come from `vat_rates`.
- **Pending purchase:** ~~inserted before the session~~ → first the session, then the row, with the frozen money, evidence and consent (31 Dec 2026: the row needs the session's id; a session without a row closes by itself, and if somebody pays there after all, the notes make the purchase). If a pending one exists (partial unique index): reuse its session if it is still open **on the same terms** (version, price, VAT, waiver text, mode), else close it at Stripe and make a new one. If Stripe says it is being paid: 409 `PAYMENT_IN_PROGRESS`, so nobody pays twice.
- **Checkout Session** on the seller's account (`stripeAccount: acct_…`, idempotency key `checkout:<purchaseId>`): one `price_data` line (EUR, guide title), `payment_intent_data.application_fee_amount`, `customer_email`, `locale`, `expires_at` = ~~30~~ 31 min (Stripe's minimum is 30 by its own clock), `success_url` = reader page (since 1 Jan 2027) with `?purchase=<id>`, `cancel_url` = guide page. Both carry the guide's readable slug: CloudFront keeps the guide page's redirect to it without the `?…`. **Cards only** (`allowed_payment_method_types: ['card']`, 31 Dec 2026; the seller's dashboard can't add others) and no conversion to other currencies (`adaptive_pricing` off).
- **Rebuildable:** session and PaymentIntent **metadata hold everything needed to recreate the purchase** (`purchaseId`, buyer, guide, version, money split, VAT country/scheme/rate, consent text id + timestamp, declared and viewer country). A webhook for an unknown purchase (after a restore) inserts it from metadata. The notes are **signed** (HMAC with `IP_HMAC_KEY`, 31 Dec 2026, `modules/purchases/purchase-notes.ts`): a seller's Stripe account is their own, so without a signature they could invent a sale. They can also copy notes we signed, so a purchase is only rebuilt when the price, the currency (EUR) and the mode match **and our commission really reached us**: we ask Stripe for the application fee as the platform, which a seller can't fake. Any other payment is logged and ignored. For a purchase we know, a total or currency that differs from the row is an error (500, Sentry): somebody has to look.
- Stripe Tax and Stripe invoices are off. Our own receipt email is the legal one.

**Webhooks:**
1. Raw body only for these routes (`express.raw`), `stripe.webhooks.constructEvent` with the mode's secret (5 min tolerance); the test endpoint refuses `livemode: true` and the live one ~~refuses `false`~~ → takes `false` and does nothing (Stripe also sends test events to a platform's live endpoint, and a refusal would count as a failed delivery; 30 Dec 2026).
2. If the event id is already in `stripe_events` → 200.
3. Fetch any extra data from Stripe **before** opening the transaction (e.g. PaymentIntent with `latest_charge` for the card country).
4. One transaction: `INSERT INTO stripe_events … ON CONFLICT DO NOTHING`; if inserted, apply the event and enqueue follow-up jobs (emails) through pg-boss **in the same transaction**.
5. Errors roll back and return 500; Stripe retries for up to 3 days; repeated failures alert through Sentry. Unknown event types are stored and acknowledged. A "paid" message about a session Stripe can't show us is an error too, so it comes again and we hear of it (31 Dec 2026).
6. `account.updated` is only a sign to look: we fetch the account fresh, because events can arrive out of order. `stripe_checked_at` keeps when we asked, so an older answer never replaces a newer one. Nothing of what an account event says is stored or logged: it describes a person (30 Dec 2026).

| Event | Effect |
|---|---|
| `checkout.session.completed` (paid), `checkout.session.async_payment_succeeded` | Purchase `paid` (+ ids, card country), receipt email. Built 31 Dec 2026 (step 3.6); still to come: `guides.sales_count`++ and the "you made a sale" email (step 4.5, before real money). An `expired` purchase that is paid after all becomes `paid` too |
| `checkout.session.async_payment_failed`, `checkout.session.expired` | Purchase `expired` |
| `account.updated` | Seller flags + onboarding status |
| `account.application.deauthorized` | Seller can't sell (`charges_enabled = false`); guides stay but "Buy" is blocked. We forget the Stripe account id, so "Continue setup" opens a new one (30 Dec 2026) |
| `charge.refunded`, `refund.updated` | `refunded_cents`, status; full refund → access removed + saved trip deleted + email (also for refunds the seller makes in their own dashboard) |
| `charge.dispute.created` | `disputes` row + evidence job |
| `charge.dispute.updated` / `closed` | Status; lost → purchase `charged_back`, access removed, saved trip deleted |

**Replay after restore:** `pnpm stripe:replay --since <dump time>` lists connected accounts (including ones created after the dump), lists each account's events since that time (Stripe keeps 30 days) and sends them through the same handler. Events it can't apply (e.g. a buyer who signed up after the dump) are reported for manual handling.

**Admin refund (legal cases only):**
1. One transaction: a `moderation_decisions` row (action `refund`) + a `refunds` row (`id` = `Idempotency-Key`, status `pending`).
2. `stripe.refunds.create({ payment_intent, amount, refund_application_fee: true }, { stripeAccount, idempotencyKey: refund.id })`: the fee (and its VAT) comes back proportionally on partial refunds.
3. If Stripe can't be reached, the `refund.execute` job retries with the same key. Webhooks confirm the final state.
4. Illegal takedown: the `takedown.refund-all` job creates one full refund per paid purchase of the guide.

**Disputes:** on `charge.dispute.created` the `dispute.prefill-evidence` job calls `disputes.update(…, { evidence, submit: false }, { stripeAccount })` with: product description, customer email, waiver wording + version + timestamp, receipt text, **access activity log** (the guide's opens, from `audit_log`; the log is built with this job, step 7.4, together with the line about it in the privacy policy; decided 1 Jan 2027), refund policy ("All sales are final, except if a guide isn't as described"). The seller is emailed. A delayed job **submits automatically 2 days before `evidence_details.due_by`** if the seller hasn't. Our fee on lost disputes is kept (~~default from payments; open there~~ → decided 20 Dec 2026; accountant checks VAT ⚖️).

## On the laptop

Selling works on the laptop with a Stripe **sandbox** (free, no real money; 30 Dec 2026):

1. In the Stripe dashboard, make a sandbox with Connect: a platform whose sellers have the full dashboard and pay Stripe's fees, with Stripe carrying the losses.
2. Its secret key (`sk_test_…`) goes in `.env` as `STRIPE_TEST_SECRET_KEY`.
3. `brew install stripe-cli`, then `stripe login`, and choose the sandbox. `stripe listen --print-secret` gives `STRIPE_WEBHOOK_SECRET_TEST`.
4. `pnpm dev`, and `pnpm stripe:listen` in a second terminal: it passes Stripe's messages on to the laptop.

Never real documents or a real bank account there. Stripe's test values work: SMS code `000-000`, birth date `1901-01-01`, address `address_full_match`, IBAN `FR1420041010050500013M02606`.
