import { startCheckout, type GuideViewer, type Language } from '@samepins/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ApiProblem, browserApi } from '~/lib/api';
import { useSubmit } from '~/lib/submit';
import type { BuyValues } from '../api/buy-schema';
import { viewerQuery } from '../api/viewer-query';

export interface StartCheckoutOptions {
  code: string;
  viewer: GuideViewer;
  language: Language;
  leaveFor: (url: string) => void;
}

/** Goes to Stripe's page. If something changed since the sheet opened, the sheet looks again. */
export function useStartCheckout({ code, viewer, language, leaveFor }: StartCheckoutOptions) {
  const queryClient = useQueryClient();

  return useSubmit(async ({ country }: BuyValues) => {
    try {
      const { checkoutUrl } = await browserApi(startCheckout, {
        body: {
          guideCode: code,
          waiverTextId: viewer.waiverTextId,
          waiverAccepted: true,
          residenceCountry: country,
          locale: language,
        },
      });
      leaveFor(checkoutUrl);
    } catch (error) {
      if (error instanceof ApiProblem && error.status < 500) {
        await queryClient.invalidateQueries(viewerQuery(code, language));
      }
      throw error;
    }
  });
}
