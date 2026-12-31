import { loadResources } from '@samepins/i18n';
import type { Language } from '@samepins/shared';

/** The sheet and its words: most visitors never open it, so the page comes without them. */
export async function loadBuySheet(language: Language) {
  const [{ BuySheet }, texts] = await Promise.all([
    import('./components/buy-sheet'),
    loadResources(language, ['checkout']),
  ]);

  return { BuySheet, texts };
}
