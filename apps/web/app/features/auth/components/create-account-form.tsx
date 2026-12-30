import { zodResolver } from '@hookform/resolvers/zod';
import { DISPLAY_NAME_MAX, PASSWORD_LENGTH } from '@samepins/shared';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { createAccountSchema, type CreateAccountValues } from '../api/form-schemas';
import { useConsent } from '../hooks/use-consent';
import { useSubmit } from '../hooks/use-submit';
import { ConsentField } from './consent-field';
import { FormProblem } from './form-problem';
import { PasswordField } from './password-field';

export interface CreateAccountFormProps {
  /** The box was ticked: the API must know before the account is created. */
  onAccept: () => Promise<void>;
  onSubmit: (values: CreateAccountValues) => Promise<void>;
}

const { min, max } = PASSWORD_LENGTH;

export function CreateAccountForm({ onAccept, onSubmit }: CreateAccountFormProps) {
  const { t } = useTranslation(['auth', 'errors']);
  const { problem: consentProblem, ...consent } = useConsent(onAccept);
  const { submit, submitting, problem } = useSubmit(onSubmit);
  const { register, handleSubmit, formState, control } = useForm({
    resolver: zodResolver(createAccountSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const { errors } = formState;
  const typed = useWatch({ control, name: 'password' }).length;
  const isLeaked = problem?.messageKey === 'codes.PASSWORD_COMPROMISED';

  const passwordError = () => {
    if (errors.password) return t('auth:password.invalid', { min, max });

    return isLeaked ? t('errors:codes.PASSWORD_COMPROMISED') : undefined;
  };

  const passwordHint = () => {
    if (typed === 0) return t('auth:password.hint', { min });
    if (typed < min) return t('auth:password.tooShort', { count: typed, min });

    return t('auth:password.longEnough');
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <Field
        id="new-name"
        label={t('auth:name.label')}
        hint={t('auth:name.hint')}
        error={errors.name && t('auth:name.invalid', { max: DISPLAY_NAME_MAX })}
      >
        {(field) => <Input autoComplete="name" {...register('name')} {...field} />}
      </Field>
      <Field
        id="new-email"
        label={t('auth:email.label')}
        error={errors.email && t('auth:email.invalid')}
      >
        {(field) => (
          <Input type="email" autoComplete="username" {...register('email')} {...field} />
        )}
      </Field>
      <PasswordField
        id="new-password"
        autoComplete="new-password"
        hint={passwordHint()}
        error={passwordError()}
        {...register('password')}
      />
      <ConsentField id="new-consent" {...consent} />

      <FormProblem problem={consentProblem ?? (isLeaked ? undefined : problem)} />
      <Button type="submit" size="lg" disabled={!consent.accepted || submitting}>
        {submitting ? t('auth:creatingAccount') : t('auth:createAccount')}
      </Button>
    </form>
  );
}
