# Payments & legal: impact on other threads (history)

## Impact on other threads

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

- **Features:** "All sales are final, except if a guide isn't as described" wording; report form for **non-signed-in** users; seller declares private/business; buyer country of residence; "Online only" shown before purchase; buyers of guides removed as illegal are refunded; minimum ages 15 (accounts) / 18 (sellers).
- **Backend:**
  - Stripe: direct charges with `application_fee_amount` = commission + VAT; connected accounts with `fees.payer = account`, `losses.payments = stripe`, full dashboard; webhooks on connected accounts
  - VAT rate table (27 rates) and buyer-country evidence stored per purchase (declared, CloudFront, card country)
  - consent record per purchase (timestamp, wording version, language)
  - own receipt emails (SES) with the VAT/exemption mention and waiver confirmation; sale emails with tax info; yearly seller summary before 31 January
  - admin refund action (refunds application fee too); dispute evidence submission
  - statements of reasons, including automatic decisions
- **Architecture:** forward CloudFront's `CloudFront-Viewer-Country` header to the origin for checkout/app requests (free, origin request policy).
