import {
  ACCOUNT_MIN_AGE,
  DEFAULT_LANGUAGE,
  SELLER_MIN_AGE,
  type Language,
  type Me,
} from '@samepins/shared';
import { AppError } from '../../shared/errors';
import { ageOn } from './age';
import { suggestHandle } from './handle';
import type { ProfileRow, ProfilesRepository } from './profiles.repository';

const HANDLE_TRIES = 5;

/** Nobody is older: a birth date before that is a typing mistake. */
const OLDEST_AGE = 120;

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
  /** Keeps a birth date for good: only support can change it. */
  setBirthDate: (me: Me, birthDate: string) => Promise<Me>;
  exists: (userId: string) => Promise<boolean>;
  isSuspended: (userId: string) => Promise<boolean>;
  /** The country someone lives in, if they said so. */
  residenceOf: (userId: string) => Promise<string | null>;
  /** Keeps where someone says they live, the first time they say it. */
  addResidence: (userId: string, country: string) => Promise<void>;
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

      const { handle, displayName, locale, role, isDemo, birthDate } = profile;
      const isAdult = birthDate === null ? null : isAdultNow(birthDate);

      return { id: userId, email, handle, displayName, locale, role, isDemo, isAdult };
    },

    setBirthDate: async (me, birthDate) => {
      const age = ageOn(birthDate, new Date());
      if (age < ACCOUNT_MIN_AGE || age > OLDEST_AGE) {
        throw new AppError(400, 'VALIDATION_FAILED', 'This birth date cannot be right');
      }

      if (!(await repo.addBirthDate(me.id, birthDate))) {
        throw new AppError(409, 'BIRTH_DATE_SET', 'Write to us to correct it');
      }

      return { ...me, isAdult: isAdultNow(birthDate) };
    },

    exists: async (userId) => Boolean((await repo.findWithEmail(userId))?.profile),

    isSuspended: async (userId) => {
      const profile = (await repo.findWithEmail(userId))?.profile;

      return profile ? isSuspendedNow(profile) : false;
    },

    residenceOf: async (userId) =>
      (await repo.findWithEmail(userId))?.profile?.residenceCountry ?? null,

    addResidence: repo.addResidence,

    languageOf: async (email) => (await repo.findLanguage(email)) ?? DEFAULT_LANGUAGE,

    endSessionsBefore: repo.endSessionsBefore,
  };
}

const isAdultNow = (birthDate: string) => ageOn(birthDate, new Date()) >= SELLER_MIN_AGE;

const signInAgain = () => new AppError(401, 'UNAUTHENTICATED', 'Sign in again');

export const suspended = () => new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended');

function isSuspendedNow({ suspendedAt, suspendedUntil }: ProfileRow): boolean {
  return suspendedAt !== null && (suspendedUntil === null || suspendedUntil > new Date());
}

const isBefore = (moment: Date, limit: Date | null) => limit !== null && moment < limit;
