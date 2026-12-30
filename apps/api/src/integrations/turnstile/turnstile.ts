import { z } from 'zod';
import { AppError } from '../../shared/errors';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 5000;

const answerSchema = z.object({
  success: z.boolean(),
  'error-codes': z.array(z.string()).default([]),
});

// Cloudflare's codes for "this token is no good". The others mean that we or they have a problem.
const REFUSALS = new Set([
  'missing-input-response',
  'invalid-input-response',
  'timeout-or-duplicate',
]);

/** Is there a person behind this request? */
export interface BotCheck {
  passes: (token: string, ip: string) => Promise<boolean>;
}

/** Cloudflare Turnstile. When it can't answer, the request is refused, but not as a robot's. */
export function createTurnstile({ secret }: { secret: string }): BotCheck {
  return {
    passes: async (token, ip) => {
      const answer = await ask({ secret, response: token, remoteip: ip });
      if (answer.success) return true;

      const codes = answer['error-codes'];
      if (codes.length > 0 && codes.every((code) => REFUSALS.has(code))) return false;

      throw unavailable(new Error(`Turnstile refused our question: ${codes.join(', ')}`));
    },
  };
}

async function ask(question: Record<string, string>): Promise<z.infer<typeof answerSchema>> {
  try {
    const response = await fetch(SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(question),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    return answerSchema.parse(await response.json());
  } catch (error) {
    throw unavailable(error);
  }
}

function unavailable(cause: unknown): AppError {
  return new AppError(503, 'SERVICE_UNAVAILABLE', 'The bot check is unavailable', { cause });
}
