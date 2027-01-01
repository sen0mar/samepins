import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Asks Docker Compose about the running stack (deploy/e2e/compose.yaml). */
export async function stack(...words: string[]): Promise<string> {
  const { stdout } = await run('docker', ['compose', '--project-name', 'samepins-e2e', ...words]);

  return stdout;
}
