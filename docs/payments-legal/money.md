# Payments: money (net per sale, risk, VAT, EU-only)

## Net per sale

Standard EU consumer card: **1.5% + €0.25** (paid by the seller). Business/premium EEA cards 1.9% + €0.25, UK cards 2.5% + €0.25.

**Phase 1: no VAT** (founder under the French VAT exemption, see VAT)

| Price | Stripe fee (seller) | Our 20% | Seller gets |
|---|---|---|---|
| €5 | €0.33 | €1.00 | €3.67 |
| €8 | €0.37 | €1.60 | €6.03 |
| €15 | €0.48 | €3.00 | €11.52 |
| €50 | €1.00 | €10.00 | €39.00 |

**Phase 2: VAT due** (example: French buyer, 20%; Spain 21%, Italy 22% give slightly different numbers)

| Price | VAT | Stripe fee (seller) | Our 20% | Seller gets |
|---|---|---|---|---|
| €5 | €0.83 | €0.33 | €0.83 | €3.01 |
| €8 | €1.33 | €0.37 | €1.33 | €4.97 |
| €15 | €2.50 | €0.48 | €2.50 | €9.52 |
| €50 | €8.33 | €1.00 | €8.33 | €32.34 |

- Application fee = our 20% + VAT (Phase 2). We pass the VAT on to the tax office.
- **Break-even in the architecture summary** (€1.60/sale at €8) holds in Phase 1; it is €1.33 in Phase 2. Both are before URSSAF social contributions (~21–26% of what we earn ⚖️).
- The seller dashboard's "you earn ≈ €X per sale" uses these formulas (Phase 2: per buyer country, show the French-rate figure as the estimate).

## Risk: chargebacks, refunds, fraud

- **Chargeback:** taken from the seller's Stripe balance + Stripe's **€20 dispute fee, paid by the seller** (not refunded even if won). If the seller's balance can't cover it, **Stripe absorbs the loss**, not us.
- **Our exposure:** only our fee on disputed sales (Stripe doesn't return it automatically; we keep it unless we refund) and reputation.
- **Fraud:** EU card payments use 3-D Secure (Strong Customer Authentication), so fraud chargebacks on authenticated payments mostly fall on the card's bank. Sign-in + bot check + Stripe Radar already reduce card testing.
- **Helping sellers win disputes:** we can submit evidence to Stripe (checkbox acceptance with timestamp, access log showing the buyer opened the guide). Backend thread.
- **Manual refunds (legal cases only):** refunded from the seller's balance; **we also refund our application fee** (and the VAT). Done by the admin; with full-dashboard accounts this is done through the API (a small admin action) or by the seller in their own dashboard.

## VAT

- **We are the deemed supplier.** EU Implementing Regulation 282/2011, Art. 9a: a platform that **authorises the charge, the delivery, or sets the general terms** of a digital service can't name the seller as the supplier. We do all three, so **the VAT on the full guide price is ours**, whichever Stripe setup is used.
- **Consequence ⚖️:** for VAT, our turnover is the **full price of every guide sold**, not only our 20%.
- **2026 thresholds:**
  - **French VAT exemption (franchise en base):** €37,500/year of services (tolerance €41,250). Receipts say "TVA non applicable, art. 293 B du CGI".
  - **EU cross-border sales to consumers:** below €10,000/year, French rules apply (so no VAT while exempt). Above, the **buyer's country rate** applies, declared through **OSS** (free, one quarterly online return at impots.gouv) ⚖️ (how OSS combines with the French exemption).
- **Rate:** the buyer country's **standard rate** (FR 20%, ES 21%, IT 22%, DE 19%…). Guides are treated as standard-rate digital services, not e-books ⚖️.
- **Buyer location evidence:** the declared country of residence + the CloudFront country + the **card country from Stripe**. One piece from a third party is enough below €100,000/year of cross-border sales.
- **Prices:** whole euros, **VAT included**; our share and the seller's share shrink with VAT (table above).
- **Sellers:** private individual → no VAT on their side. **Business seller** → their sale to us is B2B and would need self-billing invoices ⚖️ (open question).
- **Receipt content:** our name, SIREN, address; "sold on behalf of [seller]"; guide, date, price, VAT rate and amount (or the exemption mention); the withdrawal-waiver confirmation. Formal invoice for business buyers on request (manual).

## EU-only buyers: how it works

- Previews stay **visible worldwide**; only **Buy** is blocked.
- Two free checks before payment: **CloudFront's viewer-country header** (from the IP address) and the buyer's **country of residence**, asked once at the first purchase.
- If either is non-EU: "Not available in your country yet"; the buyer never reaches Stripe.
- VPNs can get around it; the law asks for reasonable evidence, not perfect blocking. Both checks and the card country are stored with the purchase ⚖️.
- **UK later:** free UK VAT registration, 20% UK VAT on UK sales, quarterly returns through approved software (possibly ~£5–15/month).
