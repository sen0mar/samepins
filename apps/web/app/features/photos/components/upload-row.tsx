import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import type { UploadProblem } from '../upload/photo-problem';
import type { UploadItem } from '../upload/upload-queue';
import { MAX_MEGABYTES } from './max-megabytes';

export interface UploadRowProps {
  item: UploadItem;
  onRetry: () => void;
  onRemove: () => void;
}

/** One photo on its way: what is happening to it, and what the person can do about it. */
export function UploadRow({ item: { name, state }, onRetry, onRemove }: UploadRowProps) {
  const { t } = useTranslation('photos');
  const picture = state.step === 'ready' ? state.photo.picture : null;

  return (
    <li className="grid grid-cols-[4rem_1fr_auto] items-center gap-3">
      <div className="aspect-4/5 w-16 overflow-hidden rounded-md bg-muted">
        {picture && (
          <img
            src={picture.thumbUrl}
            width={picture.width}
            height={picture.height}
            alt=""
            className="size-full object-cover"
          />
        )}
      </div>

      <Progress name={name} state={state} />

      <div className="flex flex-wrap justify-end gap-1">
        {state.step === 'failed' && state.problem.canRetry && (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={onRetry}
            aria-label={t('retryNamed', { name })}
          >
            {t('retry')}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="compact"
          onClick={onRemove}
          aria-label={t('remove', { name })}
        >
          <span aria-hidden="true">✕</span>
        </Button>
      </div>
    </li>
  );
}

function Progress({ name, state }: Pick<UploadItem, 'name' | 'state'>) {
  const { t } = useTranslation('photos');

  return (
    <div className="grid min-w-0 gap-1">
      <p className="truncate font-semibold">{name}</p>

      {state.step === 'failed' ? (
        <Problem problem={state.problem} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {state.step === 'uploading'
            ? t('states.uploading', { percent: state.percent })
            : t(`states.${state.step}`)}
        </p>
      )}

      {state.step === 'uploading' && (
        <progress
          value={state.percent}
          max={100}
          aria-label={t('progress', { name })}
          className="h-2 w-full accent-primary"
        />
      )}
    </div>
  );
}

function Problem({ problem }: { problem: UploadProblem }) {
  const { t } = useTranslation(['photos', 'errors']);

  return (
    <p className="text-sm font-semibold text-destructive">
      <span aria-hidden="true">! </span>
      {'reason' in problem
        ? t(`photos:problems.${problem.reason}`, { megabytes: MAX_MEGABYTES })
        : t(`errors:${problem.description.messageKey}`)}
    </p>
  );
}
