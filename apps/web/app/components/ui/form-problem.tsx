import { useTranslation } from 'react-i18next';
import type { ErrorDescription } from '~/lib/errors';

/** Why the API said no, with the reference that finds the request in our logs. */
export function FormProblem({ problem }: { problem: ErrorDescription | undefined }) {
  const { t } = useTranslation('errors');

  return (
    <p role="alert" className="font-semibold text-destructive empty:hidden">
      {problem && (
        <>
          <span aria-hidden="true">! </span>
          {t(problem.messageKey)}
          {problem.action === 'retry' && problem.requestId && (
            <> ({t('reference', { requestId: problem.requestId })})</>
          )}
        </>
      )}
    </p>
  );
}
