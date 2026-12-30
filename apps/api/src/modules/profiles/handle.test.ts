import { describe, expect, it } from 'vitest';
import { suggestHandle } from './handle';

describe('a first handle', () => {
  it.each([
    ['Ana Pérez', /^ana_perez_\d{4}$/],
    ['  Zoë -- O’Neill ', /^zoe_o_neill_\d{4}$/],
    ['X'.repeat(60), /^x{24}_\d{4}$/],
    ['山田 太郎', /^traveller_\d{4}$/],
    ['!', /^traveller_\d{4}$/],
  ])('made from "%s" follows the rules of the database', (name, expected) => {
    const handle = suggestHandle(name);

    expect(handle).toMatch(expected);
    expect(handle).toMatch(/^[a-z0-9_]{3,30}$/);
  });
});
