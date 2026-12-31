import { useTranslation } from 'react-i18next';

const POINTS = ['earn', 'own', 'stripe', 'final'] as const;

/** What a seller earns, and the rules, before they start. */
export function SellIntro() {
  const { t } = useTranslation('sell');

  return (
    <section className="flex flex-col gap-4">
      <p className="text-lg">{t('intro.body')}</p>
      <ul className="flex list-disc flex-col gap-2 pl-6">
        {POINTS.map((point) => (
          <li key={point}>{t(`intro.${point}`)}</li>
        ))}
      </ul>
    </section>
  );
}
