import { useTranslation } from 'react-i18next';

/** Until the launch no money is real, and nobody should give Stripe their own documents. */
export function TestModeNotice() {
  const { t } = useTranslation('sell');

  return (
    <aside className="rounded-lg border-2 border-dashed border-input p-4">
      <p className="font-semibold">{t('test.title')}</p>
      <p>{t('test.body')}</p>
    </aside>
  );
}
