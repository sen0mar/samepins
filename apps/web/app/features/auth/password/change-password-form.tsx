import { zodResolver } from '@hookform/resolvers/zod';
import { changePassword } from '@samepins/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Button } from '~/components/ui/button';
import { browserApi } from '~/lib/api';
import { changePasswordSchema } from '../api/form-schemas';
import { FormProblem } from '../components/form-problem';
import { NewPasswordFields } from '../components/new-password-fields';
import { PasswordField } from '../components/password-field';
import { useNewPasswordProblems } from '../hooks/use-new-password-problems';
import { useSubmit } from '../hooks/use-submit';

const EMPTY = { currentPassword: '', password: '', confirmPassword: '' };

/** The current password and a new one. This browser stays signed in, the others don't. */
export function ChangePasswordForm() {
  const { t } = useTranslation(['auth', 'errors']);
  const [isChanged, setIsChanged] = useState(false);
  const { register, handleSubmit, formState, control, reset } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY,
  });

  const change = async (typed: z.infer<typeof changePasswordSchema>) => {
    const { currentPassword, password: newPassword } = typed;
    setIsChanged(false);
    await browserApi(changePassword, { body: { currentPassword, newPassword } });
    reset(EMPTY);
    setIsChanged(true);
  };

  const { submit, submitting, problem } = useSubmit(change);
  const { errors } = formState;
  const problems = useNewPasswordProblems(errors, problem);
  const isWrong = problems.other?.messageKey === 'codes.WRONG_PASSWORD';

  const wrong = isWrong ? t('errors:codes.WRONG_PASSWORD') : undefined;

  return (
    <form
      noValidate
      aria-label={t('auth:security.change')}
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <PasswordField
        id="current-password"
        label={t('auth:password.current')}
        autoComplete="current-password"
        error={errors.currentPassword ? t('auth:password.missing') : wrong}
        {...register('currentPassword')}
      />
      <NewPasswordFields
        label={t('auth:password.new')}
        password={register('password', { deps: 'confirmPassword' })}
        confirmation={register('confirmPassword')}
        typed={useWatch({ control, name: 'password' }).length}
        {...problems.fields}
      />

      <FormProblem problem={isWrong ? undefined : problems.other} />
      <p role="status" className="font-semibold empty:hidden">
        {isChanged && t('auth:security.changed')}
      </p>
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t('auth:reset.submitting') : t('auth:reset.submit')}
      </Button>
    </form>
  );
}
