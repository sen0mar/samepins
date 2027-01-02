import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemory } from './memory';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('forgets an answer after its time', () => {
  const memory = createMemory<number>({ max: 2, keepMs: 1000 });
  memory.keep('a', 1);

  vi.advanceTimersByTime(999);
  expect(memory.get('a')).toBe(1);

  vi.advanceTimersByTime(1);
  expect(memory.get('a')).toBeUndefined();
});

it('forgets the oldest when it is full', () => {
  const memory = createMemory<number>({ max: 2, keepMs: 1000 });
  memory.keep('a', 1);
  memory.keep('b', 2);
  memory.keep('a', 3);

  memory.keep('c', 4);

  expect([memory.get('a'), memory.get('b'), memory.get('c')]).toEqual([3, undefined, 4]);
});
