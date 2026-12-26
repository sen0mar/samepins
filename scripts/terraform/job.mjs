// What a script needs to know about the GitHub job it runs in.
import { appendFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** For plan files. It goes with the job's machine. */
export const temporaryFolder = () => mkdtempSync(join(tmpdir(), 'plans-'));

/** What someone named as allowed to be deleted or replaced: names with commas in between. */
export const readAllowed = (env = process.env) =>
  (env.ALLOW_REMOVAL ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

/** Hands values to later steps and jobs. Outside GitHub there are none. */
export function setOutputs(values, env = process.env) {
  if (!env.GITHUB_OUTPUT) return;

  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}\n`);
  appendFileSync(env.GITHUB_OUTPUT, lines.join(''));
}
