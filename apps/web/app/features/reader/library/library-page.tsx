import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FormProblem } from '~/components/ui/form-problem';
import { describeError } from '~/lib/errors';
import { libraryQuery } from '../api/library-queries';
import { LibraryCard } from './library-card';

/** Every guide someone bought. Saved trips join with their own step. */
export function LibraryPage() {
  const { t } = useTranslation('library');
  const { data, error } = useQuery(libraryQuery);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t('title')}</h1>

      {!data && !error && <p role="status">{t('loading')}</p>}
      {!data && error && <FormProblem problem={describeError(error)} />}

      {data?.guides.length === 0 && (
        <div>
          <p className="text-lg font-semibold">{t('empty.title')}</p>
          <p className="text-muted-foreground">{t('empty.body')}</p>
        </div>
      )}

      {data && data.guides.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(16rem,100%),1fr))] gap-5">
          {data.guides.map((guide) => (
            <li key={guide.code}>
              <LibraryCard guide={guide} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
