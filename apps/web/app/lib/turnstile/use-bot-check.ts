import type { RefObject } from 'react';

interface BotCheck {
  containerRef: RefObject<HTMLDivElement | null>;
  getToken: () => Promise<string>;
}

export const useBotCheck: (siteKey: string, language: string) => BotCheck = () => ({
  containerRef: { current: null },
  getToken: () => Promise.reject(new Error('not built yet')),
});
