/** Emails we keep a record of (docs/database/tables-trust.md "email_log"). */
export const LOGGED_EMAILS = ['purchase-receipt'] as const;

export type LoggedEmail = (typeof LOGGED_EMAILS)[number];

/** `suppressed`: its person is a demo account, or has left. */
export const EMAIL_LOG_STATUSES = ['queued', 'sent', 'failed', 'suppressed'] as const;
