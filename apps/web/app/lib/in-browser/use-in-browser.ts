import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** False on the server and in the first render, then true: for what only the browser may render. */
export function useInBrowser(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
