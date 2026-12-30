import { signOut } from '@samepins/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { ApiProblem, browserApi } from '~/lib/api';
import { forgetSignedIn, hasSignedIn, meQuery } from '~/lib/session';

/** Who is signed in, and the way out. */
export default function SignedIn() {
  const { t } = useTranslation(['common', 'errors']);
  const queryClient = useQueryClient();
  const { data: me, error } = useQuery(meQuery);
  const hasEnded = error instanceof ApiProblem && error.status === 401;

  const leave = useMutation({
    mutationFn: () => browserApi(signOut),
    onSuccess: forgetSignedIn,
  });

  useEffect(() => {
    if (hasEnded) forgetSignedIn();
  }, [hasEnded]);

  // Signed out here, in another tab, or by the end of the session: whatever was loaded for this
  // person must not be there for the next one.
  useEffect(
    () => () => {
      if (!hasSignedIn()) queryClient.clear();
    },
    [queryClient],
  );

  return (
    <div
      role="group"
      aria-label={t('common:account.label')}
      className="flex min-w-0 items-center gap-3"
    >
      <span className="truncate font-semibold">{me?.displayName}</span>
      <Button
        variant="outline"
        className="shrink-0"
        disabled={leave.isPending}
        onClick={() => {
          leave.mutate();
        }}
      >
        {t('common:account.signOut')}
      </Button>
      <span role="alert" className="text-sm text-destructive empty:hidden">
        {leave.isError && t('errors:fallback.server')}
      </span>
    </div>
  );
}
