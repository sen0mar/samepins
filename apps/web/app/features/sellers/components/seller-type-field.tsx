import { SELLER_TYPES } from '@samepins/shared';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '~/components/ui/field';

export interface SellerTypeFieldProps {
  registration: UseFormRegisterReturn;
  isBusiness: boolean;
  isMissing: boolean;
}

/** Private person or business. Only private people can sell for now, and the page says so. */
export function SellerTypeField({ registration, isBusiness, isMissing }: SellerTypeFieldProps) {
  const { t } = useTranslation('sell');

  return (
    <fieldset aria-describedby="seller-type-note" className="flex flex-col gap-1">
      <legend className="mb-1 font-semibold">{t('form.type')}</legend>
      {SELLER_TYPES.map((type) => (
        <label key={type} className="flex min-h-11 items-center gap-3">
          <input
            type="radio"
            value={type}
            className="size-6 shrink-0 accent-primary"
            {...registration}
          />
          {t(`form.${type}`)}
        </label>
      ))}
      <p id="seller-type-note" role="status" className="text-sm empty:hidden">
        {isBusiness && t('form.businessSoon')}
      </p>
      <FieldError id="seller-type-error" message={isMissing ? t('form.typeMissing') : undefined} />
    </fieldset>
  );
}
