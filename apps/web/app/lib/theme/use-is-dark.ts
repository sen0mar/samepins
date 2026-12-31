import { useSyncExternalStore } from 'react';

const page = () => document.documentElement;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(page(), { attributeFilter: ['class'] });

  return () => {
    observer.disconnect();
  };
}

/** Whether the page is dark, for what CSS can't colour, such as a map. The server says no. */
export const useIsDark = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => page().classList.contains('dark'),
    () => false,
  );
