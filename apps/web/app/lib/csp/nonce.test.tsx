import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RouterContextProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { NonceContext, nonceRouterContext, useNonce } from './nonce';

describe('CSP nonce', () => {
  it('reaches our own inline scripts through NonceContext', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NonceContext value="abc123">{children}</NonceContext>
    );

    expect(renderHook(() => useNonce(), { wrapper }).result.current).toBe('abc123');
  });

  it('is undefined outside the server render', () => {
    expect(renderHook(() => useNonce()).result.current).toBeUndefined();
  });

  it('is empty in the load context when the server sent no CSP (pnpm dev)', () => {
    expect(new RouterContextProvider().get(nonceRouterContext)).toBe('');
  });
});
