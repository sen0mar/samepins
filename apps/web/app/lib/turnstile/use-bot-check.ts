import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { ApiProblem } from '~/lib/api';
import { loadTurnstile, type Turnstile } from './load-turnstile';

export interface BotCheck {
  /** Where the box goes if Cloudflare wants the visitor to tick one. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** A new proof that a person is here. Each works once: ask right before each request. */
  getToken: () => Promise<string>;
}

interface Pending {
  resolve: (token: string) => void;
  reject: (reason: Error) => void;
}

const failed = () => new ApiProblem(403, { code: 'CAPTCHA_FAILED' });

/** Cloudflare Turnstile, the check that a person is there (docs/backend/auth.md "Turnstile"). */
export function useBotCheck(siteKey: string, language: string): BotCheck {
  const containerRef = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: Turnstile; id: string }>(undefined);
  const pending = useRef<Pending>(undefined);

  useEffect(() => {
    // Early, so the visitor doesn't wait for it after pressing the button.
    loadTurnstile().catch(() => undefined);

    return () => {
      if (widget.current) widget.current.api.remove(widget.current.id);
      widget.current = undefined;
      pending.current?.reject(failed());
    };
  }, []);

  const getToken = useCallback(async () => {
    const api = await loadTurnstile().catch(() => {
      throw failed();
    });
    const container = containerRef.current;
    if (!container) throw failed();

    return new Promise<string>((resolve, reject) => {
      pending.current = { resolve, reject };
      const fail = () => pending.current?.reject(failed());

      if (widget.current) api.reset(widget.current.id);
      widget.current ??= {
        api,
        id: api.render(container, {
          sitekey: siteKey,
          language,
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (token) => pending.current?.resolve(token),
          'error-callback': fail,
          'timeout-callback': fail,
        }),
      };
      api.execute(widget.current.id);
    });
  }, [siteKey, language]);

  return { containerRef, getToken };
}
