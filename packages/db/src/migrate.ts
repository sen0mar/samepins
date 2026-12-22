export function runMigrations(ownerUrl: string): Promise<void> {
  return Promise.reject(new Error(`not implemented: migrate ${new URL(ownerUrl).pathname}`));
}
