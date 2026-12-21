# Product: trust requirements (badge, reviews, reports, admin, 18+)

**F18 Trusted badge.** As a buyer, I want to see which sellers are trusted so that I buy with confidence.
- A nightly job grants the badge when all five rules are met.
- Reports and automatic flags never remove it; only a moderator can, and the job then does not re-grant it.
- The badge is shown on the seller profile and on guide cards, and moderators can grant it by hand.

**F19 Reviews.** As a buyer, I want to rate a guide so that other travellers know what it's worth.
- Only buyers can review; one review per guide (1–5 stars + text), editable later.
- The guide shows its average rating and the number of reviews.
- A seller can't review their own guide.

**F20 Reports.** As a user, I want to report a guide, review or user so that rule-breaking content gets checked.
- I pick a reason (copied content, wrong or fake info, offensive, spam, other) and add an optional comment.
- Anyone, **even without an account**, can report illegal content through the DSA notice form (with the bot check).
- A report goes to the admin queue and changes nothing by itself (no auto-hide, no badge loss).
- Reports are rate-limited per user (and per IP for reports without an account).

**F21 Admin queue.** As a moderator, I want one queue for flags and reports so that I can act quickly.
- The queue shows automatic flags and reports with context (similar guide, matching photo, reporter comment).
- Actions: dismiss, hide review, add the 18+ flag, remove guide from sale (buyers keep access; guides removed as illegal are taken down for everyone and their buyers refunded), remove or grant the Trusted badge, suspend user.
- **Admin-only refund action** for legal cases: refunds the buyer from the seller's balance and also returns our application fee.
- Every decision, **including automatic ones** (blocked publish, flags), sends a **statement of reasons** to the affected user, and every action is saved in an audit log (who, what, when, why).

**F22 18+ places.** As a seller, I want to mark places that aren't for kids so that younger buyers don't buy adult content.
- Ticking "18+ place" on any stop gives the whole guide an 18+ badge in listings and on its page.
- 18+ stops can't be chosen as preview stops.
- Buying an 18+ guide requires a one-time age confirmation (birth date), which the buy sheet asks for inline if it's missing (also available in settings).
- Moderators can add the flag; "should be 18+" is a report reason.
