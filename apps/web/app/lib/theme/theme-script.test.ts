import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_SCRIPT, THEME_STORAGE_KEY } from './theme-script';

function runWith({ stored, systemDark }: { stored: string | null; systemDark: boolean }) {
  if (stored) localStorage.setItem(THEME_STORAGE_KEY, stored);

  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: systemDark && query === '(prefers-color-scheme: dark)',
  }));

  runInNewContext(THEME_SCRIPT, { localStorage, matchMedia, document });

  return document.documentElement.classList.contains('dark');
}

describe('theme script', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('follows the system setting when nothing is stored', () => {
    expect(runWith({ stored: null, systemDark: true })).toBe(true);
    document.documentElement.classList.remove('dark');
    expect(runWith({ stored: null, systemDark: false })).toBe(false);
  });

  it('keeps the visitor’s choice over the system setting', () => {
    expect(runWith({ stored: 'light', systemDark: true })).toBe(false);
    expect(runWith({ stored: 'dark', systemDark: false })).toBe(true);
  });

  it('never throws when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });

    expect(() => {
      runWith({ stored: null, systemDark: true });
    }).not.toThrow();
  });
});
