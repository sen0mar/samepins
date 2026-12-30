export const AUTH_EMAIL_QUEUE = 'auth.send-email';

export const prepareQueues: (ownerUrl: string) => Promise<void> = () => Promise.resolve();

export const queueSettings: (appUrl: string) => { connectionString: string } = (appUrl) => ({
  connectionString: appUrl,
});
