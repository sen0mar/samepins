# Product: platform requirements (share, emails, languages, how it's built)

**F23 Share previews.** As a seller, I want my links to look good on TikTok, Instagram and WhatsApp so that people click them.
- Guide and profile pages have Open Graph and Twitter tags (cover photo, title, length, price).
- A sitemap lists public guides and profiles, and `hreflang` links the language versions.

**F24 Emails.** As a user, I want the important emails so that I know what happened.
- MVP emails: ~~sign-in code~~ → email verification code, password reset link, "password changed" (21 Dec 2026), purchase receipt (repeats "All sales are final, except if a guide isn't as described"), "you made a sale", statements of reasons (guide blocked, flagged or removed), refund issued (admin refunds only).
- Emails are sent in my UI language through a job queue; demo accounts never receive email.

**F25 UI languages.** As a visitor, I want the site in my language so that it's easy to use.
- The UI is available in EN, ES, IT and FR, with the language in the URL (`/es/…`).
- Guides stay in the seller's language and show a language badge.

**F26 "How it's built".** As a recruiter, I want to see the tech behind the app so that I can judge the engineering.
- A static page with the architecture diagram, tech stack, a link to the GitHub repo and the demo button.
