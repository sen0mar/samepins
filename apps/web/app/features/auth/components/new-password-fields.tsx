import { PASSWORD_LENGTH } from '@samepins/shared';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { ShowPasswordButton } from './show-password-button';

export interface NewPasswordFieldsProps {
  /** "Password" unless the form has more than one. */
  label?: string | undefined;
  password: ComponentProps<'input'>;
  confirmation: ComponentProps<'input'>;
  /** How many characters the password has so far. */
  typed: number;
  /** Shown under the password. */
  error: string | undefined;
  isDifferent: boolean;
}

const { min } = PASSWORD_LENGTH;

/** A new password, typed twice. One button shows both. */
export function NewPasswordFields({
  label,
  password,
  confirmation,
  typed,
  error,
  isDifferent,
}: NewPasswordFieldsProps) {
  const { t } = useTranslation('auth');
  const [visible, setVisible] = useState(false);
  const shared = { type: visible ? 'text' : 'password', autoComplete: 'new-password' };

  const hint = () => {
    if (typed === 0) return t('password.hint', { min });
    if (typed < min) return t('password.tooShort', { count: typed, min });

    return t('password.longEnough');
  };

  return (
    <>
      <Field id="new-password" label={label ?? t('password.label')} hint={hint()} error={error}>
        {(control) => (
          <div className="flex flex-col items-start gap-1">
            <Input {...password} {...control} {...shared} />
            <ShowPasswordButton visible={visible} onChange={setVisible} />
          </div>
        )}
      </Field>
      <Field
        id="confirm-password"
        label={t('password.confirm')}
        error={isDifferent ? t('password.different') : undefined}
      >
        {(control) => <Input {...confirmation} {...control} {...shared} />}
      </Field>
    </>
  );
}
