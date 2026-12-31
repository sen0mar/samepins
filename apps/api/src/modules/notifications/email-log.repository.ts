import { emailLog, profiles, user, type Db, type Tx } from '@samepins/db';
import type { Language, LoggedEmail } from '@samepins/shared';
import { and, eq } from 'drizzle-orm';

/** An email to log and send. */
export interface NewLoggedEmail {
  template: LoggedEmail;
  userId: string;
  language: Language;
  /** What makes it one email: asked for twice, it leaves once. */
  dedupeKey: string;
  purchaseId: string;
}

/** An email waiting to leave, with what is only looked up now: who gets it, and where. */
export type WaitingEmail = NonNullable<Awaited<ReturnType<EmailLogRepository['findWaiting']>>>;

type Outcome =
  | { status: 'sent'; sesMessageId: string | undefined }
  | { status: 'failed' }
  | { status: 'suppressed' };

type EmailLogRepository = ReturnType<typeof createEmailLogRepository>;

export function createEmailLogRepository(db: Db) {
  return {
    /** Undefined when that email was asked for before. */
    add: async (
      { language: locale, ...email }: NewLoggedEmail,
      tx: Tx,
    ): Promise<string | undefined> => {
      const [added] = await tx
        .insert(emailLog)
        .values({ ...email, locale })
        .onConflictDoNothing({ target: emailLog.dedupeKey })
        .returning({ id: emailLog.id });

      return added?.id;
    },

    findWaiting: async (id: string) => {
      const [row] = await db
        .select({
          id: emailLog.id,
          template: emailLog.template,
          language: emailLog.locale,
          purchaseId: emailLog.purchaseId,
          to: user.email,
          isDemo: profiles.isDemo,
          deletedAt: profiles.deletedAt,
        })
        .from(emailLog)
        .innerJoin(profiles, eq(profiles.userId, emailLog.userId))
        .innerJoin(user, eq(user.id, emailLog.userId))
        .where(and(eq(emailLog.id, id), eq(emailLog.status, 'queued')));

      return row;
    },

    finish: async (id: string, outcome: Outcome): Promise<void> => {
      const sentAt = outcome.status === 'sent' ? new Date() : null;

      await db
        .update(emailLog)
        .set({ ...outcome, sentAt })
        .where(eq(emailLog.id, id));
    },
  };
}
