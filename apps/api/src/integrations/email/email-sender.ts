export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSender {
  /** Gives the id Amazon SES knows it by, if SES sent it. */
  send: (message: EmailMessage) => Promise<string | undefined>;
}
