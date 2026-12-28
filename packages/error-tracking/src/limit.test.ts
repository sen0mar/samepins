import { describe, expect, it } from 'vitest';
import { createLimit } from './limit';

const HOUR = 60 * 60 * 1000;

function limitAt(clock: { now: number }) {
  return createLimit({ most: 3, everyMs: HOUR, now: () => clock.now });
}

describe('createLimit', () => {
  it('lets the same error through once an hour', () => {
    const clock = { now: 0 };
    const mayPass = limitAt(clock);

    expect([mayPass('a'), mayPass('a'), mayPass('b')]).toEqual([true, false, true]);

    clock.now = HOUR;
    expect(mayPass('a')).toBe(true);
  });

  it('can let the same error through a few times, which all count', () => {
    const mayPass = createLimit({ most: 3, mostOfOne: 2, everyMs: HOUR });

    expect(['a', 'a', 'a', 'b', 'c'].map(mayPass)).toEqual([true, true, false, true, false]);
  });

  it('lets only a few errors through in an hour, however different', () => {
    const clock = { now: 0 };
    const mayPass = limitAt(clock);

    expect(['a', 'b', 'c', 'd', 'e'].filter(mayPass)).toEqual(['a', 'b', 'c']);

    clock.now = HOUR;
    expect(mayPass('d')).toBe(true);
  });
});
