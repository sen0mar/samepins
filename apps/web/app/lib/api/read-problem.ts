import { ERROR_CODES, type Problem } from '@samepins/shared';

const isText = (value: unknown) => typeof value === 'string';

const isTextOrMissing = (value: unknown) => value === undefined || isText(value);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isFieldError = (value: unknown) =>
  isObject(value) && isText(value['path']) && isText(value['code']);

/** One check per key of `problemSchema`: a new key there fails the type check here. */
const CHECKS: Record<keyof Problem, (value: unknown) => boolean> = {
  type: isText,
  title: isText,
  status: Number.isSafeInteger,
  code: (value) => ERROR_CODES.some((code) => code === value),
  detail: isTextOrMissing,
  requestId: isTextOrMissing,
  errors: (value) => value === undefined || (Array.isArray(value) && value.every(isFieldError)),
};

function isProblem(body: unknown): body is Problem {
  return isObject(body) && Object.entries(CHECKS).every(([key, check]) => check(body[key]));
}

/**
 * The body of an error, if it is the API's own. It says what `problemSchema` says, without Zod,
 * which public pages don't load (docs/frontend/quality.md "Performance budgets").
 */
export function readProblem(body: unknown): Problem | undefined {
  return isProblem(body) ? body : undefined;
}
