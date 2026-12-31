import { type Language, type Me, setBirthDate, startSelling } from '@samepins/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { legalTextQuery } from '~/features/legal';
import { browserApi } from '~/lib/api';
import { describeError } from '~/lib/errors';
import { meQuery } from '~/lib/session';
import { useSubmit } from '~/lib/submit';
import type { StartSellingValues } from '../api/form-schema';

export interface StartSellingOptions {
  me: Me;
  language: Language;
  leaveFor: (url: string) => void;
}

/** Saves the birth date if it was missing, then opens the seller account and goes to Stripe. */
export function useStartSelling({ me, language, leaveFor }: StartSellingOptions) {
  const queryClient = useQueryClient();
  const agreement = useQuery(legalTextQuery(browserApi, 'seller_agreement', language));

  const saveAge = async (birthDate: string) => {
    const updated = await browserApi(setBirthDate, { body: { birthDate } });
    queryClient.setQueryData(meQuery.queryKey, updated);

    return updated.isAdult;
  };

  const { submit, submitting, problem } = useSubmit(async (values: StartSellingValues) => {
    const { birthDate, sellerType, country } = values;
    const isAdult = me.isAdult ?? (await saveAge(birthDate));
    if (!isAdult || !agreement.data) return;

    const { onboardingUrl } = await browserApi(startSelling, {
      body: { sellerType, country, agreementTextId: agreement.data.id, locale: language },
    });
    leaveFor(onboardingUrl);
  });

  // Of all the form sends, only a date that can't be a birth date is refused this way.
  const isRefusedDate = problem?.messageKey === 'codes.VALIDATION_FAILED';
  const unread = agreement.error ? describeError(agreement.error) : undefined;

  return {
    submit,
    submitting,
    agreement: agreement.data,
    isRefusedDate,
    problem: isRefusedDate ? undefined : (problem ?? unread),
  };
}
