/** Remembers the last answers, in this process only. */
interface Memory<Value> {
  get: (key: string) => Value | undefined;
  /** Gives back what it keeps. */
  keep: (key: string, value: Value) => Value;
}

export function createMemory<Value>({ max, keepMs }: { max: number; keepMs: number }) {
  const answers = new Map<string, { value: Value; until: number }>();

  return {
    get: (key) => {
      const answer = answers.get(key);

      return answer && answer.until > Date.now() ? answer.value : undefined;
    },

    keep: (key, value) => {
      answers.delete(key);
      answers.set(key, { value, until: Date.now() + keepMs });

      // A Map remembers in which order things came: the first one is the oldest.
      const [oldest] = answers.keys();
      if (answers.size > max && oldest !== undefined) answers.delete(oldest);

      return value;
    },
  } satisfies Memory<Value>;
}
