import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { ShowPasswordButton } from './show-password-button';

export interface PasswordFieldProps extends ComponentProps<'input'> {
  id: string;
  /** "Password" unless the form has more than one. */
  label?: string | undefined;
  hint?: string | undefined;
  error?: string | undefined;
}

/** A password with a button to see it. Pasting and password managers work as usual. */
export function PasswordField({ id, label, hint, error, ...input }: PasswordFieldProps) {
  const { t } = useTranslation('auth');
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={label ?? t('password.label')} hint={hint} error={error}>
      {(control) => (
        <div className="flex flex-col items-start gap-1">
          <Input {...input} {...control} type={visible ? 'text' : 'password'} />
          <ShowPasswordButton visible={visible} onChange={setVisible} />
        </div>
      )}
    </Field>
  );
}
