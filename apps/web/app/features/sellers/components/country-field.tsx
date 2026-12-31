import { SELLER_COUNTRIES, type Language } from '@samepins/shared';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '~/components/ui/field';
import { Select } from '~/components/ui/select';

export interface CountryFieldProps {
  registration: UseFormRegisterReturn;
  language: Language;
  isMissing: boolean;
}

/** Where the seller lives: Stripe opens their account for that country, for good. */
export function CountryField({ registration, language, isMissing }: CountryFieldProps) {
  const { t } = useTranslation('sell');

  return (
    <Field
      id="country"
      label={t('form.country')}
      hint={t('form.countryHint')}
      error={isMissing ? t('form.countryMissing') : undefined}
    >
      {(field) => (
        <Select autoComplete="country" {...field} {...registration}>
          <option value="">{t('form.countryChoose')}</option>
          {countriesIn(language).map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

function countriesIn(language: Language) {
  const names = new Intl.DisplayNames(language, { type: 'region' });

  return SELLER_COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
    a.name.localeCompare(b.name, language),
  );
}
