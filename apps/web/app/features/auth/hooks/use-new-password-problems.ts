import { PASSWORD_LENGTH } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import type { ErrorDescription } from '~/lib/errors';

export interface NewPasswordProblems {
  /** What to show at the two fields of `NewPasswordFields`. */
  fields: { error: string | undefined; isDifferent: boolean };
  /** What the API said about anything else. */
  other: ErrorDescription | undefined;
}

/** Sorts what is wrong with a form that has a new password: a leaked one is shown at its field. */
export function useNewPasswordProblems(
  errors: { password?: unknown; confirmPassword?: unknown },
  problem: ErrorDescription | undefined,
): NewPasswordProblems {
  const { t } = useTranslation(['auth', 'errors']);
  const isLeaked = problem?.messageKey === 'codes.PASSWORD_COMPROMISED';

  const passwordError = () => {
    if (errors.password) return t('auth:password.invalid', PASSWORD_LENGTH);

    return isLeaked ? t('errors:codes.PASSWORD_COMPROMISED') : undefined;
  };

  return {
    fields: { error: passwordError(), isDifferent: Boolean(errors.confirmPassword) },
    other: isLeaked ? undefined : problem,
  };
}
