import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useIsDark } from './use-is-dark';

describe('useIsDark', () => {
  afterEach(() => {
    document.documentElement.classList.remove('dark');
  });

  it('says which theme the page shows, and follows a change', async () => {
    const { result } = renderHook(() => useIsDark());

    expect(result.current).toBe(false);

    act(() => {
      document.documentElement.classList.add('dark');
    });

    await waitFor(() => {
      expect(result.current).toBe(true);
    });
  });
});
