import type { GuidePreview } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '~/components/ui/badge';
import { CARD } from '~/components/ui/card';

/** Who sells the guide, and whether they are a private person: EU law makes us say so. */
export function SellerCard({ seller }: { seller: GuidePreview['seller'] }) {
  const { t } = useTranslation('preview');

  return (
    <section aria-labelledby="seller" className={CARD}>
      <h2 id="seller" className="text-xl">
        {t('seller.title')}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{seller.displayName}</span>
        <span className="text-muted-foreground">@{seller.handle}</span>
        <Badge>{t(`seller.${seller.sellerType}`)}</Badge>
      </div>
    </section>
  );
}
