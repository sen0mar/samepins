import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  // Class names are joined, not merged: two paddings on one button would leave the choice to CSS order.
  it.each([
    ['compact', 'px-3'],
    ['md', 'px-5'],
    ['lg', 'px-5'],
    ['xl', 'px-5'],
  ] as const)('gives the size %s one side padding: %s', (size, padding) => {
    render(<Button size={size}>Show</Button>);

    const paddings = screen.getByRole('button').className.match(/\bpx-\S+/g);

    expect(paddings).toEqual([padding]);
  });
});
