import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

export interface BirthDateFieldProps {
  registration: UseFormRegisterReturn;
  isWrong: boolean;
}

/** Asked once, of people who never gave it. */
export function BirthDateField({ registration, isWrong }: BirthDateFieldProps) {
  const { t } = useTranslation('sell');

  return (
    <Field
      id="birth-date"
      label={t('form.birthDate')}
      hint={t('form.birthDateHint')}
      error={isWrong ? t('form.birthDateInvalid') : undefined}
    >
      {(field) => <Input type="date" autoComplete="bday" {...field} {...registration} />}
    </Field>
  );
}
