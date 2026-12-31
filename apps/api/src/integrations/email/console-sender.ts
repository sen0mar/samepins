import type { EmailSender } from './email-sender';

/** For local development: the email appears in the terminal, and nobody gets it. */
export function createConsoleSender(print: (text: string) => void = printLine): EmailSender {
  return {
    send: ({ to, subject, text }) => {
      print(`\n--- Email to ${to}: ${subject}\n${text}\n---\n`);

      return Promise.resolve(undefined);
    },
  };
}

function printLine(text: string): void {
  process.stderr.write(`${text}\n`);
}
