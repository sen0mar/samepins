import { createHash } from 'node:crypto';
import { AppError } from '../../shared/errors';

const RANGE = 'https://api.pwnedpasswords.com/range/';
const PREFIX_LENGTH = 5;
const TIMEOUT_MS = 3000;

/** The passwords known from data leaks. */
export interface LeakedPasswords {
  include: (password: string) => Promise<boolean>;
}

/**
 * Have I Been Pwned. It gets the first 5 characters of the password's SHA-1 hash, answers with
 * every leaked hash that starts like that (hundreds), and we look for ours. When it can't answer,
 * we don't guess (docs/backend/auth.md "Passwords").
 */
export function createPwnedPasswords(): LeakedPasswords {
  return {
    include: async (password) => {
      const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
      const rest = hash.slice(PREFIX_LENGTH);

      return (await leakedLike(hash.slice(0, PREFIX_LENGTH))).some((line) => {
        const [leaked, times] = line.trim().split(':');

        // Lines that count 0 are padding: they hide how long the real list is.
        return leaked === rest && times !== '0';
      });
    },
  };
}

async function leakedLike(prefix: string): Promise<string[]> {
  try {
    const response = await fetch(`${RANGE}${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Have I Been Pwned answered ${String(response.status)}`);

    return (await response.text()).split('\n');
  } catch (cause) {
    throw new AppError(503, 'PASSWORD_CHECK_UNAVAILABLE', 'Try again in a few minutes', { cause });
  }
}
