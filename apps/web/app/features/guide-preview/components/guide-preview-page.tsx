import type { GuidePreview } from '@samepins/shared';
import { BuySheetHost } from '~/features/checkout';
import { usePageLanguage } from '../use-page-language';
import { BuyBar } from './buy-bar';
import { Cover } from './cover';
import { GuideIntro } from './guide-intro';
import { Itinerary } from './itinerary';
import { PriceCard } from './price-card';
import { SellerCard } from './seller-card';
import { TripMap } from './trip-map';

export interface GuidePreviewPageProps {
  guide: GuidePreview;
  /** The emergency switch of the map. */
  mapStyleUrl?: string | undefined;
}

/**
 * What everyone can see of a guide (design/README.md "Guide preview page"): one column on phones,
 * two from 900 px on, where the price and the map stay in view.
 */
export function GuidePreviewPage({ guide, mapStyleUrl }: GuidePreviewPageProps) {
  return (
    <>
      <Cover title={guide.title} language={guide.language} photo={guide.cover} />

      <div className="mt-6 flex flex-col gap-9 min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1fr)_380px] min-[900px]:items-start min-[900px]:gap-x-14">
        <GuideIntro guide={guide} />

        <aside className="flex flex-col gap-5 min-[900px]:sticky min-[900px]:top-6 min-[900px]:col-start-2 min-[900px]:row-span-3 min-[900px]:row-start-1">
          <PriceCard guide={guide} />
          <TripMap days={guide.days} styleUrl={mapStyleUrl} />
        </aside>

        <Itinerary guide={guide} />
        <SellerCard seller={guide.seller} />
      </div>

      <BuyBar priceCents={guide.priceCents} />
      <BuySheetHost guide={guide} language={usePageLanguage()} />
    </>
  );
}
