# Payments & legal: open questions

## Open questions

- ~~**Business sellers:** allow at launch (self-billing invoices needed) or private individuals only until an accountant sets it up?~~ → **Decided 20 Dec 2026:** **private individuals only at launch** ⚖️. Answering "business" shows "not available yet". The founder's own guides count as the business's own sales ⚖️. The data model already supports business sellers for later.
- ~~**Minimum price after a promo code** (V1): keep €5, or allow lower?~~ → **Decided 20 Dec 2026:** **€5 minimum** after the discount (the database already rejects purchase prices under €5).
- ~~**Our fee on lost chargebacks:** keep it (default) or give it back to the seller as goodwill?~~ → **Decided 20 Dec 2026:** **keep it**. Revisit if sellers complain. ⚖️ Accountant: can the VAT on a charged-back sale be claimed back?
- ~~**Home address vs paid business address** in the legal notice.~~ → **Decided 20 Dec 2026:** **home address at launch** (€0). An invented address is not allowed (wrong legal-notice details are an offence, and official mail goes there). A paid business address (~€15–60/month) only later, if wanted, once commission covers it.
- ~~**When to add UK / US / Switzerland** buyers.~~ → **Decided 20 Dec 2026:** **not before 6 months after launch**. From launch, count blocked buy attempts per country (backend metric). Each new country needs an accountant check first ⚖️.
- **Privacy policy and the guide editor:** the policy (version 4) doesn't name Komoot, whose place search (Photon) gets the search words and a rough map area from our server, nothing about the person. Nor does it say that we keep the guides people write. Publish a version 5 with both, and add Komoot to the providers in `compliance.md`? *(The user decides the wording, before the editor page goes live, step 4.3. 2 Jan 2027.)*
- **Express Dashboard switch:** when Stripe's preview becomes generally available. *(Verify later: switch new sellers when it's generally available, if sellers still pay the fees and Stripe still carries losses.)*
