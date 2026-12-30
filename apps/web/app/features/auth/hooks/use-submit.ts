import { useState } from 'react';
import { ApiProblem } from '~/lib/api';
import { describeProblem, type ErrorDescription } from '~/lib/errors';

export interface Submit<Input extends unknown[]> {
  submit: (...input: Input) => Promise<void>;
  submitting: boolean;
  problem: ErrorDescription | undefined;
}

/** Runs what a button does: once at a time, and with a problem to show if it fails. */
export function useSubmit<Input extends unknown[]>(
  action: (...input: Input) => Promise<void>,
): Submit<Input> {
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ErrorDescription>();

  return {
    submitting,
    problem,
    submit: async (...input) => {
      setSubmitting(true);
      setProblem(undefined);

      try {
        await action(...input);
      } catch (error) {
        setProblem(describeProblem(error instanceof ApiProblem ? error : new ApiProblem(500)));
      } finally {
        setSubmitting(false);
      }
    },
  };
}
