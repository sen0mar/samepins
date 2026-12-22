// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { serverApi } from './api.server';

describe('serverApi', () => {
  it('builds the client once and reuses it for every loader', () => {
    expect(typeof serverApi()).toBe('function');
    expect(serverApi()).toBe(serverApi());
  });
});
