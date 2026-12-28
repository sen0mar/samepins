import type { StackParser } from '@sentry/core';

// A call names a file with its whole address, a line and a column: `at run (/app/a.js:1:2)`, or
// `run@https://…/a.js:1:2` in Firefox and Safari.
const CALL = /(?:\/|node:|[a-z-]+:\/\/)[^\s()]*:\d+:\d+\)?$/;

// A longer line is a message, and searching it would take seconds. Sentry's own parser stops here too.
const LONGEST_CALL = 1_024;

/**
 * Reads only the calls of a stack trace. Node and Chrome write the message above them, and a line of
 * it that looks a little like a call would be sent as one, uncleaned.
 */
export function callsOnly(parse: StackParser): StackParser {
  return (stack, ...options) => {
    const calls = stack
      .split('\n')
      .filter((line) => line.length <= LONGEST_CALL && CALL.test(line));

    // The parser expects a first line that is no call.
    return parse(['Error', ...calls].join('\n'), ...options);
  };
}
