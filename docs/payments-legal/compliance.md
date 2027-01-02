# Legal: compliance (reporting, consumer law, DSA, documents)

## Reporting duties and the founder's status

- **Micro-entrepreneur:** register **just before Stripe live mode** (Stripe live mode and the legal notice need a SIREN). Registration is free on the official site (formalites.entreprises.gouv.fr); avoid paid intermediaries.
  - **€0 income = €0 owed.** Social contributions are a % of turnover (~21.2% BIC services, ~25.6% BNC in 2026) ⚖️ (activity type).
  - **Declare turnover every month or quarter, even €0**; a missed declaration can bring a small penalty.
  - 2026 ceilings: €83,600 (services) / €203,100 (sales) ⚖️ (whether turnover = full prices or commission only).
  - Separate bank account required only above €10,000/year two years in a row (a free one is fine).
  - CFE (local business tax): €0 in the year of creation and while turnover ≤ €5,000/year; then ~€100–500/year.
- **DAC7 (EU reporting on sellers): probably not in scope** ⚖️. It covers property rental, transport rental, **sale of physical goods** and **personal services**; pre-made digital guides are none of these. It **would apply** if custom trip planning is added later.
- **French law (art. 242 bis CGI, fines up to €50,000), applies anyway:**
  - inform sellers of their tax and social obligations **at every sale** (a line + links to impots.gouv and URSSAF in the "you made a sale" email)
  - send each seller a **yearly summary of gross sales before 31 January** (email or dashboard)
- **Later:** France's e-invoicing / e-reporting reform reaches micro-businesses in **September 2027** ⚖️.

## EU consumer law

- **Withdrawal waiver (Consumer Rights Directive art. 16(m), French Code de la consommation L221-28):** valid only with **prior express consent + acknowledgement of losing the right + confirmation on a durable medium**.
  - **Checkout checkbox**, unticked, required, in our app before Stripe Checkout:
    - EN: *"I want immediate access to this guide. I understand that I lose my 14-day right of withdrawal once access starts."*
    - FR: *"Je demande l'accès immédiat à ce guide et je reconnais perdre mon droit de rétractation de 14 jours dès le début de l'accès."*
    - ES / IT: translated, then checked by the lawyer.
  - **Stored with the purchase:** timestamp, wording version, language.
  - **Receipt email:** *"On [date] you asked for immediate access and confirmed that you lose your 14-day right of withdrawal. All sales are final. This doesn't affect your legal rights if the guide isn't as described."*
- **Changed from the features doc:** never "no refunds" alone. Everywhere: **"All sales are final, except if a guide isn't as described."** (Agreed.)
- **Guide page, next to the price:** "Instant access · All sales final · Online only, no download". "Online only" must be shown before purchase.
- **Guide not as described (Digital Content Directive):** legal guarantee of at least 2 years. Order: the seller fixes the guide → if not fixed in reasonable time or serious → partial or full refund (manual, in Stripe). Access is removed after a full refund.
- **Guide removed as illegal for everyone** (e.g. stolen photos): **its buyers are refunded** from the seller's balance (content that infringes someone's rights isn't conform).
- **Consumer mediator (mandatory in France):** a neutral, free-for-the-buyer referee for disputes we can't settle. Join one from the official list (economie.gouv.fr, "médiateurs de la consommation référencés") before the first real sale (~€25 for 3 years to ~€150/year); put its name and contact in the terms and legal notice. Its proposals are not binding. Fine without one: up to €3,000.
- **No EU ODR link needed:** the EU online dispute platform closed on 20 July 2025.
- **Marketplace transparency:** show whether the seller is a private individual or a business ⚖️ (wording when consumer rights don't apply to a private seller); explain the main sorting criteria on results pages; state that only buyers can review.
- **Checkout button:** Stripe Checkout's "Pay" ("Payer") wording is acceptable ⚖️.

## Digital Services Act (micro-enterprise)

Exempt (Art. 15, 19, 29): complaint system, out-of-court dispute bodies, trusted flaggers, transparency reports, **seller verification (Art. 30)**, minors' rules for platforms. **Still required:**
- **Notice-and-action (Art. 16):** a public "report illegal content" form that works **without an account** (changed from the features doc: agreed). Confirm receipt, decide, tell the reporter.
- **Statement of reasons (Art. 17)** to the seller for every removal, suspension, demotion or **blocked publish**, saying when the decision was automatic (photo-hash block) and how to contest it.
- **Contact points (Art. 11, 12):** one email for authorities and users.
- **Terms (Art. 14):** moderation rules in plain language.
- **Art. 18:** report threats to life or safety to the police.
- Seller identity is covered anyway by Stripe's identity check.

## Documents (drafted from templates, then reviewed by a lawyer ⚖️)

**Drafts online early** (decided 30 Dec 2026): sign-up needs Terms to accept, and it stores emails, so short drafts of the Terms and the privacy policy go online with it (build step 3.1), in four languages and marked as drafts. The texts the lawyer reviewed (step 9.6) become ~~version 2~~ → the next version. With seller onboarding (step 3.3) came a draft of the seller agreement, and version 2 of the privacy policy, which adds the seller's data and Stripe (30 Dec 2026). Version 4 of the privacy policy came with photo uploads (2 Jan 2027): what happens to a photo, its place and its fingerprint.

| Document | Key content |
|---|---|
| **Terms of service** | Who we are; accounts 15+; buying (we sell on behalf of the seller); prices incl. VAT; immediate access + waiver; all sales final + legal guarantee; buyer licence (personal use, saved copies private, no republishing or resale); content rules; moderation + notice-and-action + statements of reasons; sorting criteria; reviews (buyers only); illegal-content takedown removes access and refunds; travel info may be outdated; French law + the buyer's own consumer protections; mediator |
| **Seller agreement** | 18+, EEA Stripe account, private/business declaration; warranty: own trip, own photos, consent of recognisable people in photos, accurate info, no illegal content; licence to us (display, sell, previews/blurred copies, buyers' saved copies, irrevocable for copies already sold); 20% of price excl. VAT (15% via referral link); seller pays Stripe fees, refunds and chargebacks; we handle VAT; tax/social info; 15-day notice of changes and reasons for suspension (EU P2B rules for business sellers) |
| **Account-deletion clause** | Guides unpublished; buyers keep bought guides and seller photos in their saved trips. **Exception:** photos showing the seller or another recognisable person are removed on request (GDPR) ⚖️ |
| **Privacy policy** | Data and purposes; legal bases (contract; legal obligation for accounting/tax; legitimate interest for security, fraud and anti-copy checks); providers (AWS, Stripe, Google sign-in, Sentry, Grafana Cloud, Cloudflare Turnstile, SES); passwords stored only as hashes, and the leaked-password check (Have I Been Pwned) receives only part of a hash, no personal data (21 Dec 2026); EU–US transfers (Data Privacy Framework); retention (purchase and waiver records 10 years, logs 14 days); rights + CNIL complaint. **Photo GPS:** read only to suggest a pin, used for 24 hours at most, then stripped (backups hold it for about 30 days); the original file deleted ~~within a day~~ → as soon as the copies are made, or within two days if something goes wrong (AWS's daily clean-up can take a second day; 2 Jan 2027). Recognisable people in photos: seller's responsibility |
| **Processing register** | Simple CNIL template, kept internally |
| **Cookies** | **No banner** as long as only necessary cookies are used (session, security, language), fonts and maps are self-hosted, and stats are cookie-free (V1 views beacon with no identifier). Adding the TikTok Pixel, ads or embeds later → consent banner (free open-source tool) |
| **Legal notice** | Founder's name, address (~~home, or a paid business address~~ → **home address at launch**, decided 20 Dec 2026), SIREN, email, publication director, host (Amazon Web Services EMEA SARL, Luxembourg), mediator |
