import type { Language, LegalText, LegalTextKind } from '@samepins/shared';
import { AppError } from '../../shared/errors';
import type { LegalRepository } from './legal.repository';

export interface LegalService {
  current: (kind: LegalTextKind, locale: Language) => Promise<LegalText>;
  /** Are these the Terms someone signing up today must accept? */
  isCurrentTerms: (id: string) => Promise<boolean>;
}

export function createLegalService({ repo }: { repo: LegalRepository }): LegalService {
  return {
    current: async (kind, locale) => {
      const text = await repo.findCurrent(kind, locale);
      if (!text) throw new AppError(404, 'NOT_FOUND', 'This text is not published yet');

      return { ...text, publishedAt: text.publishedAt.toISOString() };
    },

    isCurrentTerms: async (id) => {
      const text = await repo.findById(id);
      if (text?.kind !== 'terms') return false;

      return (await repo.findCurrent('terms', text.locale))?.id === id;
    },
  };
}
