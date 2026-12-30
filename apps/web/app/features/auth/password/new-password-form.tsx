import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { newPasswordSchema } from '../api/form-schemas';
import { FormProblem } from '../components/form-problem';
import { NewPasswordFields } from '../components/new-password-fields';
import { useNewPasswordProblems } from '../hooks/use-new-password-problems';
import { useSubmit } from '../hooks/use-submit';

export interface NewPasswordFormProps {
  onSubmit: (password: string) => Promise<void>;
}

export function NewPasswordForm({ onSubmit }: NewPasswordFormProps) {
  const { t } = useTranslation('auth');
  const { submit, submitting, problem } = useSubmit(({ password }: { password: string }) =>
    onSubmit(password),
  );
  const { register, handleSubmit, formState, control } = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const problems = useNewPasswordProblems(formState.errors, problem);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <NewPasswordFields
        label={t('password.new')}
        password={register('password', { deps: 'confirmPassword' })}
        confirmation={register('confirmPassword')}
        typed={useWatch({ control, name: 'password' }).length}
        {...problems.fields}
      />

      <FormProblem problem={problems.other} />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t('reset.submitting') : t('reset.submit')}
      </Button>
    </form>
  );
}
