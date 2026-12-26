// This repo is public, and so are its logs, comments and issues. GitHub hides its own secrets in
// logs only, so everything our scripts publish goes through here first.
const HIDDEN = '(hidden)';

/** Any email address, also inside a link (`%40`). It must end like a domain: `a@123/b` is not one. */
const EMAIL = /[\w.+-]+(?:@|%40)(?:[a-z0-9-]+\.)+[a-z]{2,}/gi;

/** An SNS subscription. Whoever knows its ID can end it without signing in, so no more alarm emails. */
const SUBSCRIPTION = /arn:aws:sns:[\w-]*:\d*:[\w.-]+:[0-9a-f]{8}-[0-9a-f-]{27}/gi;

const escapeForPattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** The text without email addresses, alarm subscriptions and `privateValues` (empty ones are ignored). */
export function redact(text, privateValues = []) {
  return privateValues
    .filter(Boolean)
    .reduce(
      (result, value) => result.replace(new RegExp(escapeForPattern(value), 'gi'), HIDDEN),
      text,
    )
    .replace(EMAIL, HIDDEN)
    .replace(SUBSCRIPTION, HIDDEN);
}
