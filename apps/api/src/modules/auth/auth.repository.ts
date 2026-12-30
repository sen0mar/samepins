import { account, user, verification, type Db } from '@samepins/db';
import type { SignInMethods } from '@samepins/shared';
import { and, eq } from 'drizzle-orm';

/** What Better Auth's own functions don't offer; every other query on `auth` is theirs. */
export interface AuthRepository {
  findByEmail: (
    email: string,
  ) => Promise<{ isVerified: boolean; passwordHash: string | null } | undefined>;
  /** Removes an account nobody has proven to own. Its profile and its code go with it. */
  removeUnverified: (email: string) => Promise<void>;
  /** For someone who has just used a link we emailed: the address is theirs. */
  confirmEmail: (userId: string) => Promise<void>;
  /** Ends every link to choose a new password that is still open. */
  removeResetLinks: (userId: string) => Promise<void>;
  signInMethods: (userId: string) => Promise<SignInMethods>;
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

    confirmEmail: async (userId) => {
      await db.update(user).set({ emailVerified: true }).where(eq(user.id, userId));
    },

    // Only a reset link has the person as its value: a code has the code's hash.
    removeResetLinks: async (userId) => {
      await db.delete(verification).where(eq(verification.value, userId));
    },

    signInMethods: async (userId) => {
      const accounts = await db
        .select({ provider: account.providerId, passwordHash: account.password })
        .from(account)
        .where(eq(account.userId, userId));

      return {
        password: accounts.some(({ passwordHash }) => passwordHash !== null),
        google: accounts.some(({ provider }) => provider === 'google'),
      };
    },
  };
}
