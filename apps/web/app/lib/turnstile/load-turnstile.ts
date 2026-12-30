export interface TurnstileOptions {
  callback: (token: string) => void;
  'error-callback': () => void;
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
