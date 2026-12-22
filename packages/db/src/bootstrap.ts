import type { RoleKey } from './roles';

export interface BootstrapOptions {
  superuserUrl: string;
  database: string;
  passwords: Record<RoleKey, string>;
}

export function bootstrapDatabase(options: BootstrapOptions): Promise<void> {
  return Promise.reject(new Error(`not implemented: bootstrap ${options.database}`));
}
