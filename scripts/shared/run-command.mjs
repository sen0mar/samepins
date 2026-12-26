import { execFileSync } from 'node:child_process';

/** Node stops a command that prints more than 1 MB; a Terraform plan as JSON can be bigger. */
const MOST_OUTPUT = 64 * 1024 * 1024;

/** What a command prints. If it fails, the error's `stderr` says why. */
export function runCommand(command, args) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: MOST_OUTPUT,
  });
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
