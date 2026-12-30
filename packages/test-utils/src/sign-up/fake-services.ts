/** An email the app wanted to send, before it is written out. */
export interface CapturedEmail {
  to: string;
  language: string;
  content: { template: string; code?: string; link?: string };
}

/** Stand-ins for what sign-up needs from outside: the bot check, leaked passwords and emails. */
export interface FakeSignUpServices {
  botCheck: { passes: (token: string, ip: string) => Promise<boolean> };
  leakedPasswords: { include: (password: string) => Promise<boolean> };
  sendEmail: (email: CapturedEmail) => Promise<void>;
  /** Every email so far, oldest first. */
  emails: CapturedEmail[];
}

/** The token of a visitor the bot check refuses; it accepts every other one. */
export const ROBOT_TOKEN = 'a-robot';

/** The one password the fake knows from a leak. */
export const LEAKED_PASSWORD = 'password1234';

export function fakeSignUpServices(): FakeSignUpServices {
  const emails: CapturedEmail[] = [];

  return {
    botCheck: { passes: (token) => Promise.resolve(token !== ROBOT_TOKEN) },
    leakedPasswords: { include: (password) => Promise.resolve(password === LEAKED_PASSWORD) },
    sendEmail: (email) => {
      emails.push(email);

      return Promise.resolve();
    },
    emails,
  };
}
