import type { LegalText } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import type { PublicLegalKind } from '../legal-kinds';
import { LegalBody } from './legal-body';

export interface LegalTextPageProps {
  kind: PublicLegalKind;
  text: LegalText;
}

/** One legal text with its version. All are drafts until a lawyer has read them (build step 9.6). */
export function LegalTextPage({ kind, text }: LegalTextPageProps) {
  const { t } = useTranslation('legal');
  // Always in UTC: the server and the browser must write the same day.
  const date = new Intl.DateTimeFormat(text.locale, { dateStyle: 'long', timeZone: 'UTC' });

  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl">{t(`titles.${kind}`)}</h1>
      <p className="text-sm text-muted-foreground">
        {t('version', { version: text.version, date: date.format(new Date(text.publishedAt)) })}
      </p>
      <p className="rounded-md bg-muted p-4 font-semibold">{t('draft')}</p>
      <LegalBody body={text.body} />
    </article>
  );
}
