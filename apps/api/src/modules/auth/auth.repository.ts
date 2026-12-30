import { account, user, verification, type Db } from '@samepins/db';
import { and, eq } from 'drizzle-orm';

/** What Better Auth's own functions don't offer; every other query on `auth` is theirs. */
export interface AuthRepository {
  findByEmail: (
    email: string,
  ) => Promise<{ isVerified: boolean; passwordHash: string | null } | undefined>;
  /** Removes an account nobody has proven to own. Its profile and its code go with it. */
  removeUnverified: (email: string) => Promise<void>;
}

export function createAuthRepository(db: Db): AuthRepository {
  return {
    findByEmail: async (email) => {
      const [row] = await db
        .select({ isVerified: user.emailVerified, passwordHash: account.password })
        .from(user)
        .leftJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
        .where(eq(user.email, email));

      return row;
    },

    removeUnverified: async (email) => {
      await db.transaction(async (tx) => {
        const removed = await tx
          .delete(user)
          .where(and(eq(user.email, email), eq(user.emailVerified, false)))
          .returning({ id: user.id });
        if (!removed.length) return;

        // Its code must never confirm the account that comes next. The library's name for it.
        await tx
          .delete(verification)
          .where(eq(verification.identifier, `email-verification-otp-${email}`));
      });
    },
  };
}
