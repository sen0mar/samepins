import type { GuidePreview, Language } from '@samepins/shared';
import { useEffect, useState } from 'react';
import { useBuySheet } from '../hooks/use-buy-sheet';
import { loadBuySheet } from '../load-buy-sheet';

export interface BuySheetHostProps {
  guide: GuidePreview;
  language: Language;
}

/** Fetches the buy sheet the first time it opens, and shows it while the address says so. */
export function BuySheetHost({ guide, language }: BuySheetHostProps) {
  const { isOpen, purchaseId, close } = useBuySheet();
  const [sheet, setSheet] = useState<Awaited<ReturnType<typeof loadBuySheet>>>();

  useEffect(() => {
    if (!isOpen || sheet) return;

    let isLeft = false;
    loadBuySheet(language).then(
      (loaded) => {
        if (!isLeft) setSheet(loaded);
      },
      () => {
        // Without a connection it closes: the next click tries again.
        if (!isLeft) close();
      },
    );

    return () => {
      isLeft = true;
    };
  }, [isOpen, sheet, language, close]);

  if (!isOpen || !sheet) return null;

  return (
    <sheet.BuySheet
      guide={guide}
      language={language}
      texts={sheet.texts}
      purchaseId={purchaseId}
      onClose={close}
    />
  );
}
