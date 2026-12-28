import type { StackParser } from '@sentry/core';

const CALL = '    at ';

/**
 * Reads only the calls of a stack trace. Node and Chrome write the message above them, and a line of
 * it that looks like a call would be sent as one, unread. Other browsers leave the message out.
 */
export function callsOnly(parse: StackParser): StackParser {
  return (stack, ...options) => parse(withoutMessage(stack), ...options);
}

function withoutMessage(stack: string): string {
  const lines = stack.split('\n');
  const lastOther = lines.findLastIndex((line) => !line.startsWith(CALL));
  const calls = lines.slice(lastOther + 1);

  // The parser expects a first line that is no call.
  return calls.length > 0 ? ['Error', ...calls].join('\n') : stack;
}
