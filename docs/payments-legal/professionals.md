# Payments & legal: lawyer/accountant checklist and sources

## Needs a professional (before real money)

**Accountant**
- [ ] Activity type (BIC services vs BNC vs sales) and contribution rate
- [ ] Is micro-entrepreneur turnover the full guide prices or only our commission? (ceiling €83,600)
- [ ] VAT exemption threshold counted on full guide prices (deemed supplier)?
- [ ] OSS registration while under the French exemption; whether the EU SME cross-border exemption helps
- [ ] Standard rate vs reduced e-publication rate for guides
- [ ] Self-billing for business sellers
- [ ] E-invoicing / e-reporting from September 2027
- [ ] Rounding of VAT and commission: round half up to the cent (our default)
- [ ] Lost chargebacks: can the VAT on a charged-back sale be claimed back?
- [ ] Founder's own guides counted as the business's own sales
- [ ] Before adding UK / US / Switzerland buyers (not before 6 months after launch)

**Lawyer**
- [ ] Terms of service, seller agreement, privacy policy, legal notice (EN/FR/ES/IT)
- [ ] Contract structure: are we the seller to the buyer or an intermediary for consumer law? Wording when the seller is a private individual
- [ ] What must buyers be told about a private seller (name, contact), and where? Stripe's page and receipts show Samepins instead of the seller, and bank statements should too (1 Jan 2027)
- [ ] Withdrawal-waiver checkbox and receipt wording in all four languages
- [ ] Hosting-liability position given we are the VAT supplier (stolen photos, copyright)
- [ ] DAC7 out of scope for digital guides
- [ ] Account-deletion photo clause vs GDPR erasure
- [ ] EU-only blocking method is sufficient evidence
- [ ] Retention of moderation records, reports and audit log: 3 years (our default)
- [ ] Review the ES/IT waiver-checkbox translations before live sales in those languages

**Founder (no professional needed)**
- [ ] Register as micro-entrepreneur, just before Stripe live mode
- [ ] Join a consumer mediator from the official list
- [ ] Declare turnover every month or quarter, even €0
- [ ] Legal-notice address: home address at launch. At registration, check whether INSEE can hide it in the public SIRENE database (the legal notice still shows it)
- [ ] Buy `samepins.com` at Namecheap (auto-renew + free domain privacy on)
- [ ] Optional, once revenue: register the Samepins trademark (INPI ~€190 for one class, EUIPO ~€850). TMview showed no conflicting mark on 20 Dec 2026
- [ ] Ask Stripe, before live mode: may private sellers' accounts use "SAMEPINS" as their statement name and "Samepins" as their business name?
- [ ] Accept Stripe's Connect platform agreement in live mode and sign data-processing terms (AWS, Sentry, Grafana, Cloudflare)

## Sources

- Stripe: [Connect pricing](https://stripe.com/connect/pricing), [EU payment pricing](https://stripe.com/en-fr/payments/pricing), [EEA price changes and dispute fee](https://support.stripe.com/questions/pricing-updates-for-businesses-based-in-the-european-economic-area-(eea)), [fee payer on direct charges](https://docs.stripe.com/connect/direct-charges-fee-payer-behavior), [controller properties](https://docs.stripe.com/connect/migrate-to-controller-properties), [June 2026 Express change](https://docs.stripe.com/changelog/dahlia/2026-06-24/express-connected-accounts-v1-stripe-owned-pricing-negative-balance-liability), [Stripe Tax pricing](https://stripe.com/tax/pricing), [payout schedules](https://support.stripe.com/questions/understanding-daily-automatic-and-manual-payout-schedules)
- VAT and DAC7: [Art. 9a Reg. 282/2011](https://www.legislation.gov.uk/eur/2011/282/article/9a/data.htm), [French VAT exemption 2026](https://entreprendre.service-public.gouv.fr/actualites/A17995?lang=fr&profil=tout), [UK VAT on digital services](https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers), [DAC7 scope](https://www.deloitte.com/dk/en/services/tax/perspectives/dac7-is-your-business-under-scope), [DAC7 and content creators](https://legalblogs.wolterskluwer.com/international-tax-law-blog/dac7-and-digital-content-creators-opaque-transparency-for-influencers-streamers-and-other-content-creators/)
- French business rules: [micro-entrepreneur ceilings 2026–2028](https://www.entreprises.cci-paris-idf.fr/actualites/micro-entrepreneur-revalorisation-des-seuils-pour-2026-2028), [contributions](https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales), [art. 242 bis (BOFiP)](https://bofip.impots.gouv.fr/node/12781), [consumer mediation](https://entreprendre.service-public.gouv.fr/vosdroits/F33338?lang=fr), [mediator costs](https://www.portail-autoentrepreneur.fr/academie/creation-auto-entreprise/mediation-consommation)
- EU rules: [DSA Art. 29](https://www.springlex.eu/en/packages/dsa/dsa-regulation/article-29/), [ODR platform closure](https://cms.law/en/int/legal-updates/the-odr-platform-is-closing-what-businesses-need-to-know)
