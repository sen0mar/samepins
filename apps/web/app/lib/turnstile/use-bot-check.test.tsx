import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Turnstile, TurnstileOptions } from './load-turnstile';
import { useBotCheck } from './use-bot-check';

afterEach(() => {
  delete window.turnstile;
});

/** Cloudflare's script, answering each question with the next of `answers`. */
function fakeTurnstile(...answers: ('token' | 'error')[]) {
  let options: TurnstileOptions | undefined;
  const api = {
    render: vi.fn((_container: HTMLElement, given: TurnstileOptions) => {
      options = given;

      return 'widget';
    }),
    execute: vi.fn(() => {
      const answer = answers.shift();
      if (answer === 'token') options?.callback(`token-${String(answers.length)}`);
      else options?.['error-callback']();
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  } satisfies Turnstile;
  window.turnstile = api;

  return api;
}

function Page() {
  const { containerRef, getToken } = useBotCheck('site-key', 'es');
  const [result, setResult] = useState('');
  const ask = () => {
    getToken().then(setResult, (error: unknown) => {
      setResult(String((error as { code?: string }).code));
    });
  };

  return (
    <>
      <div ref={containerRef} />
      <button onClick={ask}>Ask</button>
      <output>{result}</output>
    </>
  );
}

const ask = () => userEvent.click(screen.getByRole('button'));

describe('useBotCheck', () => {
  it('gets a new token for each request, with one widget', async () => {
    const api = fakeTurnstile('token', 'token');
    const { unmount } = render(<Page />);

    await ask();
    expect(await screen.findByText('token-1')).toBeInTheDocument();
    await ask();
    expect(await screen.findByText('token-0')).toBeInTheDocument();
    unmount();

    expect(api.render).toHaveBeenCalledOnce();
    expect(api.render.mock.calls[0]?.[1]).toMatchObject({ sitekey: 'site-key', language: 'es' });
    expect(api.remove).toHaveBeenCalledExactlyOnceWith('widget');
  });

  it('fails like a refused check when Cloudflare gives no token', async () => {
    fakeTurnstile('error');
    render(<Page />);

    await ask();

    expect(await screen.findByText('CAPTCHA_FAILED')).toBeInTheDocument();
  });

  it('fails the same way when the script is blocked, and tries again the next time', async () => {
    const scripts = () =>
      document.head.querySelectorAll<HTMLScriptElement>('script[src*=turnstile]');
    render(<Page />);
    await ask();
    scripts()[0]?.onerror?.(new Event('error'));
    expect(await screen.findByText('CAPTCHA_FAILED')).toBeInTheDocument();

    fakeTurnstile('token');
    await ask();

    expect(await screen.findByText('token-0')).toBeInTheDocument();
    expect(scripts()).toHaveLength(0);
  });
});
