import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiProblem } from '~/lib/api';
import { ErrorSettingsContext, readErrorSettings, useErrorAttributes, watchErrors } from '.';

const settings = { dsn: 'https://key@o1.sentry.test/2', release: 'abc123' };

const listeners: [string, EventListenerOrEventListenerObject][] = [];
const listen = window.addEventListener.bind(window);
const listening = vi
  .spyOn(window, 'addEventListener')
  .mockImplementation((type, listener, options) => {
    listeners.push([type, listener]);
    listen(type, listener, options);
  });

afterEach(() => {
  for (const [type, listener] of listeners.splice(0)) window.removeEventListener(type, listener);
});

function watch(load?: () => Promise<never>) {
  const send = vi.fn();
  const loading = vi.fn(load ?? (() => Promise.resolve(send)));

  return { send, loading, report: watchErrors(settings, loading) };
}

/** Lets the promises that are ready go on. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

function throwInPage(error: unknown) {
  window.dispatchEvent(new ErrorEvent('error', { error, cancelable: true }));
}

function rejectInPage(reason: unknown) {
  window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }));
}

describe('the settings on the page', () => {
  it('go from the server to the browser through <html>', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ErrorSettingsContext value={settings}>{children}</ErrorSettingsContext>
    );
    const page = document.createElement('html');
    const attributes = renderHook(() => useErrorAttributes(), { wrapper }).result.current;
    for (const [name, value] of Object.entries(attributes)) page.setAttribute(name, value ?? '');

    expect(readErrorSettings(page)).toEqual(settings);
  });

  it('are missing without Sentry, as in local dev', () => {
    const { result } = renderHook(() => useErrorAttributes());

    expect(Object.values(result.current)).toEqual([undefined, undefined]);
    expect(readErrorSettings(document.createElement('html'))).toBeUndefined();
  });
});

describe('watchErrors', () => {
  it('loads the tracker only once the page has an error, and once', async () => {
    const { send, loading } = watch();
    await settle();
    expect(loading).not.toHaveBeenCalled();

    const [thrown, rejected] = [new Error('thrown'), new Error('rejected')];
    throwInPage(thrown);
    rejectInPage(rejected);
    await settle();

    expect(loading).toHaveBeenCalledOnce();
    expect(send.mock.calls.map(([error]) => error as unknown)).toEqual([thrown, rejected]);
  });

  it('sends an error React Router caught, with its route', async () => {
    const { send, report } = watch();
    const error = new Error('bug');
    report(error, { route: '/:lang?' });
    await settle();

    expect(send).toHaveBeenCalledExactlyOnceWith(error, { route: '/:lang?' });
  });

  it.each([
    ['an answer of the API', new ApiProblem(500)],
    ['a visitor who is offline', new ApiProblem(0)],
    ['a page that does not exist', { status: 404, statusText: '', internal: false, data: null }],
    ['a visitor who moved on', new DOMException('aborted', 'AbortError')],
    ['an error the browser hides from us', null],
  ])('leaves out %s', async (_name, error) => {
    const { loading, report } = watch();
    report(error);
    throwInPage(error);
    await settle();

    expect(loading).not.toHaveBeenCalled();
  });

  it('never makes a second error when the tracker cannot be loaded', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const { loading, report } = watch(() => Promise.reject(new Error('offline')));
    report(new Error('bug'));
    await settle();
    process.off('unhandledRejection', unhandled);

    expect(loading).toHaveBeenCalledOnce();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('does nothing without Sentry', () => {
    listening.mockClear();
    watchErrors(undefined)(new Error('bug'));

    expect(listening).not.toHaveBeenCalled();
  });
});
