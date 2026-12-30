import { rateLimitCounters as counters, type Db } from '@samepins/db';
import { sql } from 'drizzle-orm';
import { createHmac } from 'node:crypto';
import { TooManyAttempts } from './errors';

export interface RateLimit {
  name: string;
  max: number;
  windowSeconds: number;
}

export interface RateLimiter {
  /** Counts one try, and says whether it is still allowed. */
  allows: (limit: RateLimit, subject: string) => Promise<boolean>;
  /** Counts one try; over the limit it throws a 429 that says how long to wait. */
  check: (limit: RateLimit, subject: string) => Promise<void>;
}

export interface RateLimiterDeps {
  db: Db;
  /** Makes who a counter is about unreadable, even with a list of all addresses. */
  hmacKey: string;
}

/**
 * Limits shared by both API pods, kept in Postgres. `subject` is who is counted: an email or a
 * network. A counter starts at the first try and is forgotten `windowSeconds` later.
 */
export function createRateLimiter({ db, hmacKey }: RateLimiterDeps): RateLimiter {
  const keyOf = ({ name }: RateLimit, subject: string) =>
    createHmac('sha256', hmacKey).update(`${name}\n${subject}`).digest('base64url');

  const count = async (limit: RateLimit, subject: string) => {
    const end = sql`now() + make_interval(secs => ${limit.windowSeconds})`;
    const isOver = sql`${counters.resetsAt} <= now()`;

    // One statement, so tries that arrive together are all counted.
    const [counter] = await db
      .insert(counters)
      .values({ key: keyOf(limit, subject), hits: 1, resetsAt: end })
      .onConflictDoUpdate({
        target: counters.key,
        set: {
          hits: sql`CASE WHEN ${isOver} THEN 1 ELSE ${counters.hits} + 1 END`,
          resetsAt: sql`CASE WHEN ${isOver} THEN ${end} ELSE ${counters.resetsAt} END`,
        },
      })
      .returning();

    return counter ?? { hits: 1, resetsAt: new Date() };
  };

  return {
    allows: async (limit, subject) => (await count(limit, subject)).hits <= limit.max,

    check: async (limit, subject) => {
      const { hits, resetsAt } = await count(limit, subject);

      if (hits > limit.max) {
        const seconds = Math.ceil((resetsAt.getTime() - Date.now()) / 1000);
        throw new TooManyAttempts(Math.max(1, seconds));
      }
    },
  };
}
