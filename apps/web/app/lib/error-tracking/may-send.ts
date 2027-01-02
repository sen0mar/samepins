import { ERROR_ALLOWANCE_PATH } from './error-allowance';

/** Our web server counts the errors of all visitors. Anything but its clear yes is a no. */
export async function maySend(name: string): Promise<boolean> {
  const response = await fetch(`${ERROR_ALLOWANCE_PATH}${name}`);
  const answer: unknown = await response.json();

  return (
    typeof answer === 'object' && answer !== null && 'maySend' in answer && answer.maySend === true
  );
}
