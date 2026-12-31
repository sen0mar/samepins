import { profiles, user, type Db } from '@samepins/db';
import type { Language } from '@samepins/shared';
import { and, eq, isNull } from 'drizzle-orm';

type NewProfile = typeof profiles.$inferInsert;
export type ProfileRow = typeof profiles.$inferSelect;

export interface ProfilesRepository {
  /** False when the handle is taken. */
  insert: (profile: NewProfile) => Promise<boolean>;
  findWithEmail: (
    userId: string,
  ) => Promise<{ email: string; profile: ProfileRow | null } | undefined>;
  findLanguage: (email: string) => Promise<Language | undefined>;
  /** False when there was one already. */
  addBirthDate: (userId: string, birthDate: string) => Promise<boolean>;
  /** Leaves the country alone when there was one already. */
  addResidence: (userId: string, country: string) => Promise<void>;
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

    addBirthDate: async (userId, birthDate) => {
      const changed = await db
        .update(profiles)
        .set({ birthDate, updatedAt: new Date() })
        .where(and(eq(profiles.userId, userId), isNull(profiles.birthDate)))
        .returning({ userId: profiles.userId });

      return changed.length > 0;
    },

    addResidence: async (userId, residenceCountry) => {
      await db
        .update(profiles)
        .set({ residenceCountry, updatedAt: new Date() })
        .where(and(eq(profiles.userId, userId), isNull(profiles.residenceCountry)));
    },

    endSessionsBefore: async (userId, moment) => {
      await db
        .update(profiles)
        .set({ sessionsValidAfter: moment, updatedAt: new Date() })
        .where(eq(profiles.userId, userId));
    },
  };
}
