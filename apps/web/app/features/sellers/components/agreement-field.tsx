import type { LegalText } from '@samepins/shared';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '~/components/ui/field';
import { LegalBody } from '~/features/legal';

export interface AgreementFieldProps {
  /** Missing while it loads. */
  text: LegalText | undefined;
  registration: UseFormRegisterReturn;
  isMissing: boolean;
}

/** The seller agreement, and the box that accepts it: never ticked for the person. */
export function AgreementField({ text, registration, isMissing }: AgreementFieldProps) {
  const { t } = useTranslation('sell');

  return (
    <div className="flex flex-col gap-2">
      {text && <Agreement text={text} />}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-primary"
          aria-describedby="accepted-error"
          {...registration}
        />
        {t('form.accept')}
      </label>
      <FieldError id="accepted-error" message={isMissing ? t('form.acceptMissing') : undefined} />
    </div>
  );
}

/** The whole text, folded up. */
function Agreement({ text }: { text: LegalText }) {
  const { t } = useTranslation('sell');

  return (
    <details className="rounded-md border p-4">
      <summary className="min-h-6 cursor-pointer font-semibold text-primary underline">
        {t('form.agreement')}
      </summary>
      <div lang={text.locale} className="mt-4 flex flex-col gap-3 wrap-anywhere">
        <p className="text-sm text-muted-foreground">{t('form.draft')}</p>
        <LegalBody body={text.body} />
      </div>
    </details>
  );
}
