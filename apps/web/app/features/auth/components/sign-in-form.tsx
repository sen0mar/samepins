import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { FormProblem } from '~/components/ui/form-problem';
import { Input } from '~/components/ui/input';
import { useSubmit } from '~/lib/submit';
import { signInSchema, type SignInValues } from '../api/form-schemas';
import { PasswordField } from './password-field';

export interface SignInFormProps {
  /** Where a reset link can be asked for. */
  forgotPath: string;
  onSubmit: (values: SignInValues) => Promise<void>;
}

export function SignInForm({ forgotPath, onSubmit }: SignInFormProps) {
  const { t } = useTranslation('auth');
  const { submit, submitting, problem } = useSubmit(onSubmit);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = formState;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <Field id="sign-in-email" label={t('email.label')} error={errors.email && t('email.invalid')}>
        {(control) => (
          <Input type="email" autoComplete="username" {...register('email')} {...control} />
        )}
      </Field>
      <PasswordField
        id="sign-in-password"
        autoComplete="current-password"
        error={errors.password && t('password.missing')}
        {...register('password')}
      />
      <a
        href={forgotPath}
        className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline"
      >
        {t('forgot.link')}
      </a>

      <FormProblem problem={problem} />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t('signingIn') : t('signIn')}
      </Button>
    </form>
  );
}
