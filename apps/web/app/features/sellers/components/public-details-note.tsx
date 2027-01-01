import { useTranslation } from 'react-i18next';

const POINTS = ['ours', 'phone', 'private'] as const;

/** What buyers see of a seller through Stripe, and how to keep personal details out of it. */
export function PublicDetailsNote() {
  const { t } = useTranslation('sell');

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl">{t('publicDetails.title')}</h2>
      <ul className="flex list-disc flex-col gap-2 pl-6">
        {POINTS.map((point) => (
          <li key={point}>{t(`publicDetails.${point}`)}</li>
        ))}
      </ul>
    </section>
  );
}
