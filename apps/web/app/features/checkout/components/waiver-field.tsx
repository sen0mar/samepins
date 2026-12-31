import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '~/components/ui/field';

export interface WaiverFieldProps {
  /** The exact words that are kept with the purchase. */
  text: string;
  registration: UseFormRegisterReturn;
  isMissing: boolean;
}

/** The buyer asks for access now and gives up the right of withdrawal: never ticked for them. */
export function WaiverField({ text, registration, isMissing }: WaiverFieldProps) {
  const { t } = useTranslation('checkout');

  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 gap-3">
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-primary"
          aria-describedby="waiver-error"
          aria-invalid={isMissing}
          {...registration}
        />
        {text}
      </label>
      <p className="text-sm text-muted-foreground">{t('agree.draft')}</p>
      <FieldError id="waiver-error" message={isMissing ? t('agree.missing') : undefined} />
    </div>
  );
}
