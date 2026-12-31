import type { Language, LegalText, LegalTextKind } from '@samepins/shared';
import { AppError } from '../../shared/errors';
import type { LegalRepository } from './legal.repository';

export interface LegalService {
  current: (kind: LegalTextKind, locale: Language) => Promise<LegalText>;
  /** Is this the text someone must accept today? */
  isCurrent: (kind: LegalTextKind, id: string) => Promise<boolean>;
}

export function createLegalService({ repo }: { repo: LegalRepository }): LegalService {
  return {
    current: async (kind, locale) => {
      const text = await repo.findCurrent(kind, locale);
      if (!text) throw new AppError(404, 'NOT_FOUND', 'This text is not published yet');

      return { ...text, publishedAt: text.publishedAt.toISOString() };
    },

    isCurrent: async (kind, id) => {
      const text = await repo.findById(id);
      if (text?.kind !== kind) return false;

      return (await repo.findCurrent(kind, text.locale))?.id === id;
    },
  };
}
