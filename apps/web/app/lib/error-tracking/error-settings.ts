import { createContext, use } from 'react';

/** Where the browser sends its errors, and the release it runs. Every visitor can read both. */
export interface ErrorSettings {
  dsn: string;
  release: string | undefined;
}

/** From the server to the page (server render only; undefined in the browser, and without Sentry). */
export const ErrorSettingsContext = createContext<ErrorSettings | undefined>(undefined);

/** As attributes of `<html>`: the browser needs them before React runs. */
export function useErrorAttributes(): Record<`data-${string}`, string | undefined> {
  const settings = use(ErrorSettingsContext);

  return { 'data-errors-to': settings?.dsn, 'data-release': settings?.release };
}

/** What the server wrote into the page. */
export function readErrorSettings(page: HTMLElement): ErrorSettings | undefined {
  const { errorsTo, release } = page.dataset;

  return errorsTo ? { dsn: errorsTo, release } : undefined;
}
