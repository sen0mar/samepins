# Tech stack: open questions

## Open questions

- ~~Does iOS keep the photo's GPS location when it converts HEIC → JPEG in the file picker? Test on a real iPhone (GPS is only a pin suggestion, so losing it is acceptable).~~ → yes (2 Jan 2027): `../frontend/open-questions.md`.
- Is the SSR `web` pod's real RAM within budget? Measure; the fallback is publish-time pre-rendering. *(Verify while coding.)*
- ~~Storybook timing~~ → from the first component (frontend thread).
- ~~Payments stack (Stripe Connect / Billing): payments thread.~~ → answered in `docs/payments-legal/` (Stripe Connect direct charges; Stripe Billing later for subscriptions).
