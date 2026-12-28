export interface LimitOptions {
  /** How many errors may pass in one period, however different. */
  most: number;
  /** How often the same error may pass in one period. */
  mostOfOne?: number;
  everyMs: number;
  now?: () => number;
}

/**
 * Lets each error through once per period, and only so many in all: one broken page must not use up
 * the month's free events. The log still has every one of them.
 */
export function createLimit({
  most,
  everyMs,
  now = Date.now,
}: LimitOptions): (error: string) => boolean {
  const passed = new Set<string>();
  let start = now();

  return (error) => {
    if (now() - start >= everyMs) {
      passed.clear();
      start = now();
    }

    if (passed.has(error) || passed.size >= most) return false;
    passed.add(error);

    return true;
  };
}
