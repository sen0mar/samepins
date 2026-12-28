export interface LimitOptions {
  /** How many errors may pass in one period, all together. */
  most: number;
  /** How often the same error may pass in one period. */
  mostOfOne?: number;
  everyMs: number;
  now?: () => number;
}

/**
 * Lets each error through once per period (or `mostOfOne` times), and only so many in all: one broken page must not use up
 * the month's free events. The log still has every one of them.
 */
export function createLimit({
  most,
  mostOfOne = 1,
  everyMs,
  now = Date.now,
}: LimitOptions): (error: string) => boolean {
  const passed = new Map<string, number>();
  let all = 0;
  let start = now();

  return (error) => {
    if (now() - start >= everyMs) {
      passed.clear();
      all = 0;
      start = now();
    }

    const ofThisOne = passed.get(error) ?? 0;
    if (ofThisOne >= mostOfOne || all >= most) return false;

    passed.set(error, ofThisOne + 1);
    all += 1;

    return true;
  };
}
