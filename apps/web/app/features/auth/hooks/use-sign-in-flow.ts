import {
  getMe,
  giveSignUpConsent,
  sendVerificationCode,
  signIn,
  signUp,
  verifyEmail,
  type Language,
} from '@samepins/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiProblem, browserApi } from '~/lib/api';
import { meQuery, rememberSignedIn } from '~/lib/session';
import type { CreateAccountValues, SignInValues } from '../api/form-schemas';
import { termsQuery } from '../api/terms-query';

/**
 * Where the visitor is. The password stays in the page's memory until the code is confirmed,
 * because the code alone opens nothing (docs/backend/auth.md "Passwords").
 */
type Step =
  { name: 'form' } | { name: 'code'; email: string; password: string } | { name: 'finish' };

export interface SignInFlowOptions {
  language: Language;
  /** A new proof that a person is here (lib/turnstile). */
  getToken: () => Promise<string>;
}

export interface SignInFlow {
  step: Step;
  /** Tells the API that the visitor is old enough and accepts today's Terms. */
  giveConsent: () => Promise<void>;
  signIn: (values: SignInValues) => Promise<void>;
  createAccount: (values: CreateAccountValues) => Promise<void>;
  confirmCode: (code: string) => Promise<void>;
  resendCode: () => Promise<void>;
  /** For an account that lacked its profile: giving the consent has just created it. */
  finishAccount: () => Promise<void>;
  startAgain: () => void;
}

/**
 * The steps from a form to a session, after which `meQuery` knows who is signed in. Each function
 * fails with the API's problem.
 */
export function useSignInFlow({ language, getToken }: SignInFlowOptions): SignInFlow {
  const [step, setStep] = useState<Step>({ name: 'form' });
  const queryClient = useQueryClient();

  const enter = async () => {
    try {
      queryClient.setQueryData(meQuery.queryKey, await browserApi(getMe));
    } catch (error) {
      if (!hasCode(error, 'PROFILE_INCOMPLETE')) throw error;

      setStep({ name: 'finish' });
      return;
    }

    rememberSignedIn();
  };

  const giveConsent = async () => {
    const terms = await queryClient.query({ ...termsQuery(language), staleTime: 0 });
    await browserApi(giveSignUpConsent, {
      body: { termsTextId: terms.id, ageConfirmed: true, locale: language },
    });
  };

  return {
    step,
    giveConsent,

    signIn: async ({ email, password }) => {
      try {
        const captchaToken = await getToken();
        await browserApi(signIn, { body: { email, password, captchaToken } });
      } catch (error) {
        if (!hasCode(error, 'EMAIL_NOT_VERIFIED')) throw error;

        setStep({ name: 'code', email, password });
        return;
      }

      await enter();
    },

    createAccount: async ({ name, email, password }) => {
      const captchaToken = await getToken();
      await browserApi(signUp, { body: { name, email, password, captchaToken } });

      setStep({ name: 'code', email, password });
    },

    confirmCode: async (code) => {
      if (step.name !== 'code') return;

      const { email, password } = step;
      await browserApi(verifyEmail, { body: { email, password, code } });
      await enter();
    },

    resendCode: async () => {
      if (step.name !== 'code') return;

      const captchaToken = await getToken();
      await browserApi(sendVerificationCode, { body: { email: step.email, captchaToken } });
    },

    finishAccount: enter,

    startAgain: () => {
      setStep({ name: 'form' });
    },
  };
}

function hasCode(error: unknown, code: ApiProblem['code']): boolean {
  return error instanceof ApiProblem && error.code === code;
}
