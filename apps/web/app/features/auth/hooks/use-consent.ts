import { useState } from 'react';
import { useSubmit } from '~/lib/submit';

/** The consent box: ticking it tells the API at once, and it stays empty if that fails. */
export function useConsent(onAccept: () => Promise<void>) {
  const [accepted, setAccepted] = useState(false);
  const { submit, submitting, problem } = useSubmit(async () => {
    await onAccept();
    setAccepted(true);
  });

  return {
    accepted,
    accepting: submitting,
    problem,
    onChange: (ticked: boolean) => {
      if (ticked) void submit();
      else setAccepted(false);
    },
  };
}
