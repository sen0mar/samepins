import { DEFAULT_LANGUAGE, type Language, type Me } from '@samepins/shared';
import { AppError } from '../../shared/errors';
import { suggestHandle } from './handle';
import type { ProfileRow, ProfilesRepository } from './profiles.repository';

const HANDLE_TRIES = 5;

/** What someone agreed to before their account existed. */
export interface Consent {
  termsTextId: string;
  locale: Language;
  acceptedAt: Date;
}

export interface ProfilesService {
  create: (person: { userId: string; displayName: string; consent: Consent }) => Promise<void>;
  /**
   * The person behind a session that began at `sessionStart`. Throws when that session no longer
   * counts, whatever the session's own cookie says.
   */
  admit: (userId: string, sessionStart: Date) => Promise<Me>;
  exists: (userId: string) => Promise<boolean>;
  isSuspended: (userId: string) => Promise<boolean>;
  languageOf: (email: string) => Promise<Language>;
  /** Signs the person out of every session that began before `moment`, at once. */
  endSessionsBefore: (userId: string, moment: Date) => Promise<void>;
}

export function createProfilesService({ repo }: { repo: ProfilesRepository }): ProfilesService {
  return {
    create: async ({ userId, displayName, consent }) => {
      const { termsTextId, locale, acceptedAt } = consent;

      for (let tries = 0; tries < HANDLE_TRIES; tries++) {
        const isCreated = await repo.insert({
          userId,
          displayName,
          handle: suggestHandle(displayName),
          locale,
          termsTextId,
          termsAcceptedAt: acceptedAt,
          minAgeConfirmedAt: acceptedAt,
        });
        if (isCreated) return;
      }

      throw new Error(`No free handle in ${String(HANDLE_TRIES)} tries`);
    },

    admit: async (userId, sessionStart) => {
      const found = await repo.findWithEmail(userId);
      if (!found) throw signInAgain();

      const { email, profile } = found;
      if (!profile) throw new AppError(409, 'PROFILE_INCOMPLETE', 'Accept the Terms to finish');
      if (profile.deletedAt || isBefore(sessionStart, profile.sessionsValidAfter)) {
        throw signInAgain();
      }
      if (isSuspendedNow(profile)) throw suspended();

      const { handle, displayName, locale, role, isDemo } = profile;

      return { id: userId, email, handle, displayName, locale, role, isDemo };
    },

    exists: async (userId) => Boolean((await repo.findWithEmail(userId))?.profile),

    isSuspended: async (userId) => {
      const profile = (await repo.findWithEmail(userId))?.profile;

      return profile ? isSuspendedNow(profile) : false;
    },

    languageOf: async (email) => (await repo.findLanguage(email)) ?? DEFAULT_LANGUAGE,

    endSessionsBefore: repo.endSessionsBefore,
  };
}

const signInAgain = () => new AppError(401, 'UNAUTHENTICATED', 'Sign in again');

export const suspended = () => new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended');

function isSuspendedNow({ suspendedAt, suspendedUntil }: ProfileRow): boolean {
  return suspendedAt !== null && (suspendedUntil === null || suspendedUntil > new Date());
}

const isBefore = (moment: Date, limit: Date | null) => limit !== null && moment < limit;
