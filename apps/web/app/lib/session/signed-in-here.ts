import { useSyncExternalStore } from 'react';

const KEY = 'signed-in';

const listeners = new Set<() => void>();

/**
 * Notes that someone signed in with this browser. The session itself is in a cookie our code
 * can't read, so without this note every visitor's page would have to ask the API.
 */
export function rememberSignedIn(): void {
  write(() => {
    localStorage.setItem(KEY, '1');
  });
}

export function forgetSignedIn(): void {
  write(() => {
    localStorage.removeItem(KEY);
  });
}

/** Always false on the server and in the first render: public pages are the same for everybody. */
export function useHasSignedIn(): boolean {
  return useSyncExternalStore(listen, hasSignedIn, () => false);
}

export function hasSignedIn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // The visitor blocks storage.
    return false;
  }
}

function write(change: () => void): void {
  try {
    change();
  } catch {
    // The visitor blocks storage: the header then keeps offering to sign in.
  }

  for (const listener of listeners) listener();
}

/** `storage` tells the other tabs. */
function listen(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}
