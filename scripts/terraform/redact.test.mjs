import { describe, expect, it } from 'vitest';
import { redact } from './redact.mjs';

describe('redact', () => {
  it('hides every email address, whoever it belongs to', () => {
    expect(redact('sends to jane.doe+aws@mail.example.com, or "x@example.io"')).toBe(
      'sends to (hidden), or "(hidden)"',
    );
    expect(redact('?to=jane%40example.com')).toBe('?to=(hidden)');
  });

  it('hides the private values it is told, in any letter case', () => {
    expect(redact('call +33 6 00 or +33 6 00, Jane', ['+33 6 00', 'jane'])).toBe(
      'call (hidden) or (hidden), (hidden)',
    );
  });

  it('ignores settings that are empty or missing', () => {
    expect(redact('unchanged', ['', undefined])).toBe('unchanged');
  });

  // Whoever knows it can stop the alarm emails, without signing in to AWS.
  it('hides the ID of an alarm subscription, but not of its topic', () => {
    const topic = 'arn:aws:sns:eu-west-1:123456789012:samepins-alerts';

    expect(redact(`${topic}:f37c6745-ed96-469e-a80a-fea4764c23bc on ${topic}`)).toBe(
      `(hidden) on ${topic}`,
    );
  });

  it("leaves GitHub's subjects and image digests alone", () => {
    const text = 'repo:sen0mar@223242415/samepins@1505161514:pull_request api@sha256:abc';

    expect(redact(text)).toBe(text);
  });
});
