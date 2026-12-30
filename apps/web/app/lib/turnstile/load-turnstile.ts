const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export interface TurnstileOptions {
  sitekey: string;
  /** The check only starts when we ask for it. */
  execution: 'execute';
  /** Nothing to see, unless Cloudflare wants the visitor to tick a box. */
  appearance: 'interaction-only';
  language: string;
  callback: (token: string) => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
}

export interface Turnstile {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  execute: (widget: string) => void;
  reset: (widget: string) => void;
  remove: (widget: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | undefined;

/** Cloudflare's script, loaded once, and again if it failed (a visitor who was offline). */
export function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);

  loading ??= addScript().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });

  return loading;
}

function addScript(): Promise<Turnstile> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;

    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile did not start'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Turnstile could not be loaded'));
    };

    document.head.append(script);
  });
}
