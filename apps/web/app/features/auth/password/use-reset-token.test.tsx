import { act, renderHook, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import { useResetToken } from './use-reset-token';

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

it('clears the address bar again when the same link is opened twice in one tab', async () => {
  window.history.replaceState(null, '', '/reset-password#token=abc123');
  const { result } = renderHook(useResetToken, { wrapper: BrowserRouter });
  expect(window.location.hash).toBe('');

  act(() => {
    window.location.hash = 'token=abc123';
  });

  await waitFor(() => {
    expect(window.location.hash).toBe('');
  });
  expect(result.current).toBe('abc123');
});
