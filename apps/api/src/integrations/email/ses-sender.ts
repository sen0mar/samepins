import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import type { EmailSender } from './email-sender';

/** The only address our role may send from (infra/platform/pod-roles.tf). */
const FROM = 'Samepins <no-reply@samepins.com>';

/** infra/platform/email.tf. */
const CONFIGURATION_SET = 'samepins';

export function createSesSender(client = new SESv2Client()): EmailSender {
  return {
    send: async ({ to, subject, html, text }) => {
      const command = new SendEmailCommand({
        FromEmailAddress: FROM,
        ConfigurationSetName: CONFIGURATION_SET,
        Destination: { ToAddresses: [to] },
        Content: {
          Simple: { Subject: utf8(subject), Body: { Html: utf8(html), Text: utf8(text) } },
        },
      });

      try {
        return (await client.send(command)).MessageId;
      } catch (error) {
        // AWS repeats the address in its message, and errors are logged and kept with the job.
        // eslint-disable-next-line preserve-caught-error -- That is why the cause is left out.
        throw new Error(`SES refused an email: ${error instanceof Error ? error.name : 'unknown'}`);
      }
    },
  };
}

function utf8(Data: string) {
  return { Data, Charset: 'UTF-8' };
}
