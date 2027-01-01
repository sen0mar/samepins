# Payments & legal: summary for the hub

> **Status: FINAL. Agreed with the user on 20 Dec 2026.**
> Fits `docs/product/`, `docs/infra/` and `docs/tech-stack/`. Prices and rules checked 19–20 Dec 2026 (sources in `professionals.md`).
> **Not legal or tax advice.** Items marked ⚖️ must be checked by a lawyer or an accountant before real money is taken (see the checklist in `professionals.md`).
> **Budget:** no change to the €20/month AWS budget. Business costs (mediator, CFE, one-off reviews) are **kept outside** the €20, as decided by the user.

## In one paragraph

Sellers connect a **full Stripe account**. Each sale is a **direct charge** on the seller's account: **the seller pays Stripe's fees, Stripe carries losses from chargebacks and negative balances, and we pay Stripe nothing** (no Connect fees). We take our **20% of the price excluding VAT** as an application fee; once VAT applies, the VAT goes through the application fee too. For VAT **we are the "deemed supplier"** of every guide (EU rule), so VAT is ours on the full price, but we pay **none while the founder is under the French VAT exemption** (franchise en base). **Buyers: EU only at launch.** "All sales are final" is valid through an unticked checkbox at checkout and a confirmation in the receipt, **but it never removes the legal remedy when a guide isn't as described**. As a micro-business we have only the light Digital Services Act duties. The founder registers as a **micro-entrepreneur** (free) and joins a **consumer mediator** just before the first real sale; nothing is needed to build or run the demo.

## Decisions

| Area | Decision | Why |
|---|---|---|
| Stripe charge type | **Direct charges** (payment on the seller's Stripe account, our share as `application_fee_amount`) | With destination charges Stripe always bills the platform: €2 per seller paid in a month + 0.25% + €0.10 per payout, and we'd carry chargebacks. Unprofitable at €5–8 |
| Stripe account setup | ~~Controller properties: `fees.payer = account`, `losses.payments = stripe`~~ → the same deal in Accounts v2 (`../backend/stripe.md` "Onboarding", 30 Dec 2026): the seller pays the fees, Stripe carries the losses, **full Stripe Dashboard** (Standard-like). Switch to the **Express Dashboard** when Stripe's June 2026 preview (Express + Stripe pricing + Stripe liability) is generally available | €0 Connect fees; Stripe bears negative balances |
| What buyers see of a seller at Stripe | **Samepins' name, email and website**, filled in when the account is opened; `/sell` tells sellers how to keep their phone number and address out of it (1 Jan 2027, `../backend/stripe.md` "Onboarding") ⚖️ | On a direct charge Stripe treats the seller as the shop, and would show a private person's name and email |
| Who pays Stripe fees | **The seller**, directly to Stripe (card fee, €20 dispute fee, Instant Payouts) | Confirms the features thread's "Stripe handles pricing" |
| Merchant of record | On the card payment: **the seller**. For VAT: **us** (deemed supplier). For consumer law: we apply consumer rules to **every** sale ⚖️ | Legal fiction for VAT can't be avoided (see "VAT" in `money.md`) |
| Commission | **20% (15% via the seller's referral link, V1) of the price excluding VAT** | VAT belongs to the state |
| Payouts | **Daily, automatic, Stripe's standard schedule.** No payout delay or reserve on our side | Stripe holds money from risky accounts itself, and carries the losses |
| Trusted badge | Trust signal only, **no payout effect** | Not needed for risk under this model |
| Buyers | **EU only at launch** (UK, US, others later) | The UK requires VAT registration from the first £ for foreign sellers of digital services |
| Sellers | Must have a Stripe account in an **EEA country** (asked in our form; not Iceland, where Stripe opens no accounts), be **18+**, and declare **"private individual" or "business"** at onboarding | VAT, consumer-law labelling, simpler payouts |
| Ages | **Accounts 15+, sellers 18+**, 18+ guides: self-declared birth date is enough | 18+ stops are only "not for kids" (bars, clubs), nothing legally restricted |
| Stripe Tax | **Not used.** Our own table of the 27 EU VAT rates (€0) | Doesn't fit direct charges where the platform owes the VAT; 0.5% or ~€0.50 per sale |
| Receipts | **Our own receipt email (SES)**, not Stripe's | We are the VAT supplier; must confirm the withdrawal waiver |
| Business structure | **Micro-entrepreneur**, registered **just before Stripe live mode** | Free, €0 owed with €0 income |
| Business costs | **Outside the €20 AWS budget** (user decision) | |

## Other handed-over items

- **Everything in Stripe test mode until launch** (decided 30 Dec 2026): `/sell` says that no money is real, and `STRIPE_MODE` is switched at launch (`../backend/stripe.md` "Setup").
- **Demo on Stripe test mode inside the production app:** fine legally; separate test keys, test receipts clearly marked "Demo", no emails (already decided).
- **Promo codes (V1):** created and funded by the seller; commission on the discounted price ⚖️ (minimum price after discount, see open questions).
- **Referral links (V1):** 15% commission, same formula (on price excl. VAT).
- **Subscriptions (later, Stripe Billing):** sold by us directly, our own VAT as normal; check Stripe Billing's fee then.

## Budget flags (outside the €20 AWS budget, agreed)

| Item | When | Cost |
|---|---|---|
| Micro-entrepreneur registration | Before live mode | €0 |
| Consumer mediator | Before the first real sale | ~€25 for 3 years to ~€150/year (≈ €1–4/month) |
| CFE | From year 2 and only above €5,000/year turnover | ~€100–500/year |
| URSSAF contributions | On income only | ~21–26% of turnover |
| Lawyer + accountant review | Once, before launch | ~€650–1,900 (rough estimate) |
| Business address (to keep home address private) | Optional; not taken at launch (decided 20 Dec 2026) | ~€10–25/month (2026 offers: ~€15–60 HT/month) |
| Stripe Tax | Not used | €0 (was 0.5% or ~€0.50/sale) |
| UK VAT (if UK added) | Later | Free registration; filing software possibly ~£5–15/month |
