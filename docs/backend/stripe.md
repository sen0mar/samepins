# Backend: Stripe

## Stripe

**Setup:** two Stripe clients from config: **live** (real accounts) and **test** (demo only, chosen when `is_demo`). Webhook endpoints are **Connect** endpoints (events from connected accounts), one per mode, each with its own secret.

**Onboarding (F10):**
1. `POST /seller` checks 18+, stores the private/business declaration and the seller-agreement consent. At launch `sellerType = business` is refused with a "not available yet" problem (decided 20 Dec 2026).
2. `stripe.accounts.create({ controller: { fees: { payer: 'account' }, losses: { payments: 'stripe' }, stripe_dashboard: { type: 'full' }, requirement_collection: 'stripe' }, capabilities: { card_payments, transfers }, metadata: { userId } })`.
3. `accountLinks.create({ type: 'account_onboarding', refresh_url, return_url })` → redirect.
4. On return, `GET /seller` fetches the account fresh from Stripe; `account.updated` webhooks keep `charges_enabled`, `payouts_enabled` and `onboarding_status` in sync. **"Identity verified"** (Trusted badge) = `payouts_enabled` (Stripe has verified identity before paying out).
5. The dashboard links to `https://dashboard.stripe.com` (login links only exist for Express accounts).

**Checkout (F07):**
- **Guards, in order:** signed in and not suspended → guide published, seller `charges_enabled` → not own guide, not already owned → demo ↔ demo only → EU location + EU residence → 18+ age if needed → waiver ticked with the **current waiver text for the user's locale**.
- **Money** (`computeSaleSplit` in `packages/shared`, integer cents, round half up): `net = round(price / (1 + rate))`, `vat = price − net` (0 under `franchise_en_base`), `commission = round(net × 20%)`, `application_fee = commission + vat`. The VAT scheme is a config value (`VAT_SCHEME`); rates come from `vat_rates`.
- **Pending purchase:** inserted with the frozen money, evidence and consent. If a pending one exists (partial unique index): reuse its session if still open, else expire it at Stripe and create a new one.
- **Checkout Session** on the seller's account (`stripeAccount: acct_…`, idempotency key `checkout:<purchaseId>`): one `price_data` line (EUR, guide title), `payment_intent_data.application_fee_amount`, `customer_email`, `locale`, `expires_at` = 30 min, `success_url` = reader page with `?purchase=<id>`, `cancel_url` = guide page.
- **Rebuildable:** session and PaymentIntent **metadata hold everything needed to recreate the purchase** (`purchaseId`, buyer, guide, version, money split, VAT country/scheme/rate, consent text id + timestamp, declared and viewer country). A webhook for an unknown purchase (after a restore) inserts it from metadata.
- Stripe Tax and Stripe invoices are off. Our own receipt email is the legal one.

**Webhooks:**
1. Raw body only for these routes (`express.raw`), `stripe.webhooks.constructEvent` with the mode's secret (5 min tolerance); the test endpoint refuses `livemode: true` and the live one refuses `false`.
2. If the event id is already in `stripe_events` → 200.
3. Fetch any extra data from Stripe **before** opening the transaction (e.g. PaymentIntent with `latest_charge` for the card country).
4. One transaction: `INSERT INTO stripe_events … ON CONFLICT DO NOTHING`; if inserted, apply the event and enqueue follow-up jobs (emails) through pg-boss **in the same transaction**.
5. Errors roll back and return 500; Stripe retries for up to 3 days; repeated failures alert through Sentry. Unknown event types are stored and acknowledged.

| Event | Effect |
|---|---|
| `checkout.session.completed` (paid), `checkout.session.async_payment_succeeded` | Purchase `paid` (+ ids, card country), `guides.sales_count`++, receipt + "you made a sale" emails |
| `checkout.session.async_payment_failed`, `checkout.session.expired` | Purchase `expired` |
| `account.updated` | Seller flags + onboarding status |
| `account.application.deauthorized` | Seller can't sell (`charges_enabled = false`); guides stay but "Buy" is blocked |
| `charge.refunded`, `refund.updated` | `refunded_cents`, status; full refund → access removed + saved trip deleted + email (also for refunds the seller makes in their own dashboard) |
| `charge.dispute.created` | `disputes` row + evidence job |
| `charge.dispute.updated` / `closed` | Status; lost → purchase `charged_back`, access removed, saved trip deleted |

**Replay after restore:** `pnpm stripe:replay --since <dump time>` lists connected accounts (including ones created after the dump), lists each account's events since that time (Stripe keeps 30 days) and sends them through the same handler. Events it can't apply (e.g. a buyer who signed up after the dump) are reported for manual handling.

**Admin refund (legal cases only):**
1. One transaction: a `moderation_decisions` row (action `refund`) + a `refunds` row (`id` = `Idempotency-Key`, status `pending`).
2. `stripe.refunds.create({ payment_intent, amount, refund_application_fee: true }, { stripeAccount, idempotencyKey: refund.id })`: the fee (and its VAT) comes back proportionally on partial refunds.
3. If Stripe can't be reached, the `refund.execute` job retries with the same key. Webhooks confirm the final state.
4. Illegal takedown: the `takedown.refund-all` job creates one full refund per paid purchase of the guide.

**Disputes:** on `charge.dispute.created` the `dispute.prefill-evidence` job calls `disputes.update(…, { evidence, submit: false }, { stripeAccount })` with: product description, customer email, waiver wording + version + timestamp, receipt text, **access activity log** (the guide's opens, from `audit_log`), refund policy ("All sales are final, except if a guide isn't as described"). The seller is emailed. A delayed job **submits automatically 2 days before `evidence_details.due_by`** if the seller hasn't. Our fee on lost disputes is kept (~~default from payments; open there~~ → decided 20 Dec 2026; accountant checks VAT ⚖️).
