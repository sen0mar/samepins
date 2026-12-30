import { profiles, user, type Db } from '@samepins/db';
import type { Language } from '@samepins/shared';
import { eq } from 'drizzle-orm';

type NewProfile = typeof profiles.$inferInsert;
export type ProfileRow = typeof profiles.$inferSelect;

export interface ProfilesRepository {
  /** False when the handle is taken. */
  insert: (profile: NewProfile) => Promise<boolean>;
  findWithEmail: (
    userId: string,
  ) => Promise<{ email: string; profile: ProfileRow | null } | undefined>;
  findLanguage: (email: string) => Promise<Language | undefined>;
  endSessionsBefore: (userId: string, moment: Date) => Promise<void>;
}

export function createProfilesRepository(db: Db): ProfilesRepository {
  return {
    insert: async (profile) => {
      const inserted = await db
        .insert(profiles)
        .values(profile)
        .onConflictDoNothing({ target: profiles.handle })
        .returning({ userId: profiles.userId });

      return inserted.length > 0;
    },

    findWithEmail: async (userId) => {
      const [row] = await db
        .select({ email: user.email, profile: profiles })
        .from(user)
        .leftJoin(profiles, eq(profiles.userId, user.id))
        .where(eq(user.id, userId));

      return row;
    },

    findLanguage: async (email) => {
      const [row] = await db
        .select({ locale: profiles.locale })
        .from(profiles)
        .innerJoin(user, eq(profiles.userId, user.id))
        .where(eq(user.email, email));

      return row?.locale;
    },

    endSessionsBefore: async (userId, moment) => {
      await db
        .update(profiles)
        .set({ sessionsValidAfter: moment, updatedAt: new Date() })
        .where(eq(profiles.userId, userId));
    },
  };
}
