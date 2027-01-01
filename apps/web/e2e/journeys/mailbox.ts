import { expect } from '@playwright/test';
import { stack } from './stack';

/** The code in the email to a new account: this stack prints emails in the API's log. */
export async function emailedCode(address: string): Promise<string> {
  let code = '';

  await expect
    .poll(
      async () => {
        const log = await stack('logs', '--no-log-prefix', 'api');
        const email = log.split(`--- Email to ${address}:`)[1] ?? '';

        return (code = /\b\d{6}\b/.exec(email)?.[0] ?? '');
      },
      { message: `an email with a code for ${address}`, timeout: 20_000 },
    )
    .not.toBe('');

  return code;
}
