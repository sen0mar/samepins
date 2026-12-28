import { describe, expect, it } from 'vitest';
import { withoutPrivateData } from './private-data';

describe('withoutPrivateData', () => {
  it.each([
    ['an email address', 'no user jane.doe+x@example.com here', 'no user <email> here'],
    ['an encoded one', 'GET /u/jane%40example.com', 'GET /u/<email>'],
    ['an IP address', 'connect ECONNREFUSED 203.0.113.7:5432', 'connect ECONNREFUSED <ip>:5432'],
    ['a newer IP address', 'from 2001:db8::ff00:42:8329 refused', 'from <ip> refused'],
    ['a position', 'no stop at 48.858370, -2.294481', 'no stop at <number>, <number>'],
    ['what follows # in an address', 'at https://x.com/reset#token=abc', 'at https://x.com/reset'],
    ['a query string', 'GET /search?q=my+secret&p=2 failed', 'GET /search failed'],
    ['a search with an apostrophe', "GET /search?q=d'Artagnan%20Paris", 'GET /search'],
    ['a quoted token', "at /reset#token='abc'", 'at /reset'],
    ['a named token', 'refused ?token=abc', 'refused ?token=<value>'],
    ['one without a question mark', 'refused resetToken=abc', 'refused resetToken=<value>'],
    ['an email address in any language', 'no josé@münchen.de here', 'no <email> here'],
    [
      'a newer IP address with its port',
      'from 2001:0db8:85a3:0000:0000:8a2e:0370:7334:44321',
      'from <ip>',
    ],
    ['a long id', 'no guide 0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b', 'no guide <id>'],
    [
      'text that is not JSON',
      `Unexpected token 'm', "my "diary" is" is not valid JSON`,
      `Unexpected token 'm', "<value>" is not valid JSON`,
    ],
    [
      'the end of such a text',
      `Unexpected token 'm', ..."my diary"... is not valid JSON`,
      `Unexpected token 'm', "<value>" is not valid JSON`,
    ],
  ])('takes out %s', (_name, text, expected) => {
    expect(withoutPrivateData(text)).toBe(expected);
  });

  it.each([
    "Cannot read properties of undefined (reading 'name')",
    'Minified React error #418; see the docs',
    'SubscriptionRequiredExceptionFromSomewhere in v11.29.0',
    'Invalid configuration:\n✖ Invalid input: expected string\n  → at DATABASE_URL',
    'timeout after 5000 ms, 12.5 % done',
  ])('leaves an ordinary message alone: %s', (text) => {
    expect(withoutPrivateData(text)).toBe(text);
  });

  it('cuts a very long message', () => {
    expect(withoutPrivateData('word '.repeat(1_000))).toHaveLength(1_000);
  });

  it('is quick on a text made to be slow', () => {
    const start = performance.now();
    // Just short enough to be searched whole.
    for (const bit of ['a.', '1:', '/', 'a@', 'a@a.', '%40', '"', '-', '1.', '?a', 'token']) {
      withoutPrivateData(bit.repeat(1_999 / bit.length));
    }

    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
