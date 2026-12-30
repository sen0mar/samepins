# Product: account requirements (sign-in, account, demo)

## MVP features

**F01 Sign up / sign in.** As a visitor, I want to ~~sign in with Google or an email code so that I can buy or sell without a password~~ → sign up and sign in with my email and a password, or with Google, so that I can buy or sell (decided 21 Dec 2026, `adr/0003-passwords-and-google-sign-in.md`).
- The Google button creates or signs in to an account in one step.
- ~~An email code (6 digits) expires after ~10 min and allows a few tries; the same email can't request codes beyond the rate limit.~~ → Signing up with email asks for a name, the email and a password, typed twice (at least 12 characters; known leaked passwords are refused). A 6-digit code sent to the email (valid ~10 min, a few tries) confirms it before the first sign-in.
- **"Forgot password?"** on the sign-in page emails a reset link (valid 1 hour, single use). After a reset I'm signed out everywhere and get a "password changed" email.
- Wrong email or password gives one message that doesn't reveal whether the email has an account.
- After signing in from a guide's "Buy" button, I land back on that guide.
- ~~Every sign-in (and so every sign-up) requires~~ → Every sign-up with email, and every Google sign-in (Google can't tell new from returning users), requires (21 Dec 2026) a ticked **"I'm 15 or older and accept the Terms"** checkbox. Signing in with a password doesn't.

**F02 Account settings + delete account.** As a user, I want to manage my profile and delete my account so that I control my data.
- I can change my name, avatar, handle, bio, social handles, UI language and country of residence, and confirm my age (birth date) for 18+ guides. The birth date is **set once** and can't be changed afterwards (support can correct it).
- **Password** (21 Dec 2026): I can change my password (current one + new one; my other devices are signed out), or have a reset link emailed to me if I forgot it. If I only use Google, I can set a password the same way.
- Deleting warns that photos used in buyers' saved trips are kept, then removes my account and unpublishes my guides.
- Buyers keep access to guides they already bought from me.

**F03 Demo mode.** As a recruiter, I want to try the full app in one click so that I can judge the project without signing up.
- "Try the demo" creates a 24 h account with sample guides, a draft guide and sample seller stats, with a visible "Demo" banner.
- Sample guides can be bought with the Stripe test card; buying a real guide is blocked with a clear message.
- Anything the demo creates is visible only to that account, no emails are sent, and an hourly job deletes it once its 24 h are up.
