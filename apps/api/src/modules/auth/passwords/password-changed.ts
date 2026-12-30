import type { Logger } from 'pino';
import type { AuthEmail } from '../../notifications';
import type { ProfilesService } from '../../profiles';
import type { AuthRepository } from '../auth.repository';

export interface Owner {
  id: string;
  email: string;
}

/** What follows every new password. Sessions from before `sessionsFrom` no longer count. */
export type PasswordChanged = (owner: Owner, sessionsFrom: Date) => Promise<void>;

export interface PasswordChangedDeps {
  profiles: ProfilesService;
  repo: AuthRepository;
  sendEmail: (email: AuthEmail) => Promise<void>;
  inBackground: (work: Promise<unknown>) => void;
  logger: Logger;
}

export function createPasswordChanged(deps: PasswordChangedDeps): PasswordChanged {
  const { profiles, repo, sendEmail, inBackground, logger } = deps;

  const tellOwner = async (email: string) => {
    const language = await profiles.languageOf(email);
    await sendEmail({ to: email, language, content: { template: 'password-changed' } });
  };

  return async ({ id, email }, sessionsFrom) => {
    // The library has deleted the sessions, but their signed cookies would work for 5 more minutes.
    await profiles.endSessionsBefore(id, sessionsFrom);
    await repo.removeResetLinks(id);

    // The password has changed whether or not the email leaves.
    inBackground(
      tellOwner(email).catch((error: unknown) => {
        logger.error({ err: error }, 'the owner of a new password could not be told');
      }),
    );
  };
}
