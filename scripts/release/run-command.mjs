import { execFileSync } from 'node:child_process';

/** What a command prints. If it fails, the error's `stderr` says why. */
export function runCommand(command, args) {
  return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** What `read` answers, or null when it fails because the thing doesn't exist. */
export function orNull(read, notFound) {
  try {
    return read();
  } catch (error) {
    if (String(error.stderr).includes(notFound)) return null;

    throw error;
  }
}
