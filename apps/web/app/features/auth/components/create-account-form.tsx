import { zodResolver } from '@hookform/resolvers/zod';
import { DISPLAY_NAME_MAX } from '@samepins/shared';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { FormProblem } from '~/components/ui/form-problem';
import { Input } from '~/components/ui/input';
import { useSubmit } from '~/lib/submit';
import { createAccountSchema, type CreateAccountValues } from '../api/form-schemas';
import { useConsent } from '../hooks/use-consent';
import { useNewPasswordProblems } from '../hooks/use-new-password-problems';
import { ConsentField } from './consent-field';
import { NewPasswordFields } from './new-password-fields';

export interface CreateAccountFormProps {
  /** The box was ticked: the API must know before the account is created. */
  onAccept: () => Promise<void>;
  onSubmit: (values: CreateAccountValues) => Promise<void>;
}

export function CreateAccountForm({ onAccept, onSubmit }: CreateAccountFormProps) {
  const { t } = useTranslation('auth');
  const { problem: consentProblem, ...consent } = useConsent(onAccept);
  const { submit, submitting, problem } = useSubmit(onSubmit);
  const { register, handleSubmit, formState, control } = useForm({
    resolver: zodResolver(createAccountSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });
  const { errors } = formState;
  const typed = useWatch({ control, name: 'password' }).length;
  const problems = useNewPasswordProblems(errors, problem);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <Field
        id="new-name"
        label={t('name.label')}
        hint={t('name.hint')}
        error={errors.name && t('name.invalid', { max: DISPLAY_NAME_MAX })}
      >
        {(field) => <Input autoComplete="name" {...register('name')} {...field} />}
      </Field>
      <Field id="new-email" label={t('email.label')} error={errors.email && t('email.invalid')}>
        {(field) => (
          <Input type="email" autoComplete="username" {...register('email')} {...field} />
        )}
      </Field>
      <NewPasswordFields
        password={register('password', { deps: 'confirmPassword' })}
        confirmation={register('confirmPassword')}
        typed={typed}
        {...problems.fields}
      />
      <ConsentField id="new-consent" {...consent} />

      <FormProblem problem={consentProblem ?? problems.other} />
      <Button type="submit" size="lg" disabled={!consent.accepted || submitting}>
        {submitting ? t('creatingAccount') : t('createAccount')}
      </Button>
    </form>
  );
}
