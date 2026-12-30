# 0003: Email + password sign-in, with Google as an extra option

- **Date:** 21 Dec 2026
- **Status:** accepted. The hashing library is replaced by [0005](0005-argon2-from-node.md)

## Context
The design phase had made sign-in passwordless: Google, or a 6-digit code sent by email for every sign-in, with no passwords at all. The user never asked for that. They wanted classic email + password accounts, with Google sign-in as an addition, and a way to reset a password both from the sign-in page and from the profile page.

## Decision
- **Sign-in:** email + password, or Google. The demo button is unchanged. Admins and moderators still sign in with Google only.
- **Email verification:** a new account must confirm its email with a 6-digit code before it can sign in. Codes are used only for this.
- **Password reset:** by an emailed link (1 h, single use), from "Forgot password?" on the sign-in page and from the account page. A reset signs out every session.
- **Passwords:** 12 to 128 characters, no composition rules, checked against known leaked passwords (Have I Been Pwned, k-anonymity: only 5 characters of a SHA-1 hash leave the server).
- **Hashing:** Argon2id (`@node-rs/argon2`) with OWASP's minimum settings (19 MiB memory, 2 iterations, 1 lane), plugged into Better Auth.
- **Protections:** no account enumeration (same answers whether an email exists or not), rate limits per email and per IP with no permanent lockout, invisible Turnstile, sessions revoked on password change and reset, a "your password was changed" email, unverified accounts can't sign in or be taken over through Google linking.

Details: `docs/backend/auth.md` "Passwords".

## Alternatives
- **Passwordless (email code every time):** nothing to steal or reset, but not what the user wants, and slower for returning users on a new device.
- **Email code sign-in as a third option:** more paths to secure and explain; rejected by the user.
- **Reset by 6-digit code:** works better inside TikTok/Instagram in-app browsers, but the user chose the classic link.
- **scrypt (Better Auth's default):** built into Node.js and safe, but Argon2id is OWASP's first choice and shows the skill.
- **8 or 15 characters minimum:** 8 is the weakest acceptable; 15 (NIST's single-factor rule) is likely to annoy users.

## Consequences
- More to build: sign-up form, verification step, reset page, password section in the account page, three new emails.
- One more dependency (`@node-rs/argon2`, prebuilt for arm64) and one outside call (Have I Been Pwned) on password changes.
- Each password hash briefly uses ~19 MiB of memory; the k6 test (`infra/operations.md`) must include sign-ins.
- A password database is now something to protect: hashes only, never logged, never returned by the API.
