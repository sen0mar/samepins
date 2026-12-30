import { account, user, type Db } from '@samepins/db';
import { and, eq } from 'drizzle-orm';

/** What Better Auth's own functions don't offer; every other query on `auth` is theirs. */
export interface AuthRepository {
  findByEmail: (
    email: string,
  ) => Promise<{ isVerified: boolean; passwordHash: string | null } | undefined>;
  /** Removes an account nobody has proven to own. Its profile goes with it. */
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
      await db.delete(user).where(and(eq(user.email, email), eq(user.emailVerified, false)));
    },
  };
}
