# Product: buying requirements (buy, read, library)

**F07 Buy a guide.** As a signed-in user, I want to pay quickly so that I get the full guide right away.
- "Buy" opens Stripe Checkout with the price including VAT; I must sign in first if I haven't.
- Access is granted only after Stripe confirms payment (webhook), then I'm taken to the full guide and get a receipt email.
- "All sales are final, except if a guide isn't as described" and "Online only" are shown at checkout; the first must be ticked and is repeated in the receipt.
- I must give my country of residence; buying is blocked unless both it and the CloudFront viewer country are in the EU.
- I can't buy a guide I already own or my own guide.

**F08 Read a bought guide.** As a buyer, I want the full guide on a map so that I can follow it while travelling.
- Day tabs, a stop list linked to map pins (tap one to highlight the other), and full-size photos.
- Each stop has an "Open in Google Maps" link.
- Photos are served through CloudFront signed URLs, only to buyers.

**F09 Library + private copy.** As a buyer, I want to save an editable copy so that I can adapt the trip to my plans.
- My library lists bought guides and saved trips.
- "Save to my trips" makes a snapshot I can edit: reorder, delete or add stops, notes and my own photos (kept private, up to 50 per saved trip).
- A saved trip has no publish option anywhere; it is online only.
