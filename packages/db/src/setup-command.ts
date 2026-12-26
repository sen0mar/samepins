type Env = Record<string, string | undefined>;

export function runSetupCommand(...given: [env: Env, options: string[]]): Promise<string> {
  return Promise.reject(new Error(`not implemented (${String(given.length)} settings)`));
}
