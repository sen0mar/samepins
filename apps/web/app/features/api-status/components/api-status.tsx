import { useTranslation } from 'react-i18next';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import type { ApiHealth } from '../api/load-api-status';

export interface ApiStatusProps {
  health: ApiHealth;
  checking: boolean;
  onCheckAgain: () => void;
}

/** The API's health as a badge (with the reason when down) and a button to ask again. */
export function ApiStatus({ health, checking, onCheckAgain }: ApiStatusProps) {
  const { t } = useTranslation(['status', 'errors']);
  const up = health.status === 'up';

  return (
    <section
      aria-labelledby="api-status-title"
      className="flex max-w-prose flex-col items-start gap-4 rounded-lg border bg-card p-6 text-card-foreground shadow-sm"
    >
      <h2 id="api-status-title" className="text-xl">
        {t('status:title')}
      </h2>
      <div role="status" className="flex flex-col items-start gap-2">
        <Badge variant={up ? 'trusted' : 'destructive'}>
          {up ? t('status:up') : t('status:down')}
        </Badge>
        {!up && (
          <p className="text-sm text-muted-foreground">
            {t(`errors:${health.error.messageKey}`)}
            {health.error.requestId && (
              <> ({t('errors:reference', { requestId: health.error.requestId })})</>
            )}
          </p>
        )}
      </div>
      <Button variant="outline" disabled={checking} onClick={onCheckAgain}>
        {checking ? t('status:checking') : t('status:checkAgain')}
      </Button>
    </section>
  );
}
