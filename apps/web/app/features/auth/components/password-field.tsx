import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

export interface PasswordFieldProps extends ComponentProps<'input'> {
  id: string;
  hint?: string | undefined;
  error?: string | undefined;
}

/** A password with a button to see it. Pasting and password managers work as usual. */
export function PasswordField({ id, hint, error, ...input }: PasswordFieldProps) {
  const { t } = useTranslation('auth');
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={t('password.label')} hint={hint} error={error}>
      {(control) => (
        <div className="flex flex-col items-start gap-1">
          <Input {...input} {...control} type={visible ? 'text' : 'password'} />
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 px-3"
            onClick={() => {
              setVisible(!visible);
            }}
          >
            {visible ? t('password.hide') : t('password.show')}
          </Button>
        </div>
      )}
    </Field>
  );
}
