import { EU_COUNTRIES, type Language } from '@samepins/shared';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '~/components/ui/field';
import { Select } from '~/components/ui/select';
import { countriesIn } from '~/lib/format';
import { ELSEWHERE } from '../api/buy-schema';

export interface ResidenceFieldProps {
  registration: UseFormRegisterReturn;
  language: Language;
  error: string | undefined;
}

/** Where the buyer lives, asked at their first purchase: we only sell in the EU. */
export function ResidenceField({ registration, language, error }: ResidenceFieldProps) {
  const { t } = useTranslation('checkout');

  return (
    <Field id="residence" label={t('country.label')} hint={t('country.hint')} error={error}>
      {(field) => (
        <Select autoComplete="country" {...field} {...registration}>
          <option value="">{t('country.choose')}</option>
          {countriesIn(EU_COUNTRIES, language).map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
          <option value={ELSEWHERE}>{t('country.other')}</option>
        </Select>
      )}
    </Field>
  );
}
