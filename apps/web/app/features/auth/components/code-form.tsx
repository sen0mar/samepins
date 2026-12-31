import { VERIFICATION_CODE } from '@samepins/shared';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { CodeInput } from '~/components/ui/code-input';
import { Field } from '~/components/ui/field';
import { FormProblem } from '~/components/ui/form-problem';
import { ApiProblem } from '~/lib/api';
import { useSubmit } from '~/lib/submit';
import { ResendCode } from './resend-code';

export interface CodeFormProps {
  email: string;
  onConfirm: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  onOtherEmail: () => void;
}

/** Shown under the boxes; any other problem is about the whole form. */
const CODE_PROBLEMS: string[] = ['codes.INVALID_CODE', 'codes.TOO_MANY_ATTEMPTS'];

const { digits, minutes } = VERIFICATION_CODE;

export function CodeForm({ email, onConfirm, onResend, onOtherEmail }: CodeFormProps) {
  const { t } = useTranslation(['auth', 'errors']);
  const [code, setCode] = useState('');
  const [isIncomplete, setIsIncomplete] = useState(false);
  const { submit, submitting, problem } = useSubmit(async (typed: string) => {
    try {
      await onConfirm(typed);
    } catch (error) {
      // Full boxes take no more digits. After a lost connection, the code may still be right.
      if (error instanceof ApiProblem && error.code === 'INVALID_CODE') setCode('');
      throw error;
    }
  });
  const codeProblem = problem && CODE_PROBLEMS.includes(problem.messageKey) ? problem : undefined;
  const input = useRef<HTMLInputElement>(null);

  // The form before this one is gone, and the keyboard's place on the page with it.
  useEffect(() => input.current?.focus(), []);

  const codeError = () => {
    if (isIncomplete) return t('auth:code.invalid');

    return codeProblem && t(`errors:${codeProblem.messageKey}`);
  };

  const confirm = (event: SyntheticEvent) => {
    event.preventDefault();
    setIsIncomplete(code.length < digits);
    if (code.length === digits) void submit(code);
  };

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={confirm}>
      <h2 className="text-xl">{t('auth:code.title')}</h2>
      <p className="wrap-anywhere">{t('auth:code.body', { email, minutes })}</p>
      <p>{t('auth:code.spam')}</p>

      <Field id="code" label={t('auth:code.label')} error={codeError()}>
        {(control) => (
          <CodeInput ref={input} digits={digits} value={code} onChange={setCode} {...control} />
        )}
      </Field>

      <FormProblem problem={codeProblem ? undefined : problem} />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t('auth:code.confirming') : t('auth:code.confirm')}
      </Button>

      <ResendCode onResend={onResend} />
      <Button type="button" variant="ghost" onClick={onOtherEmail}>
        {t('auth:code.otherEmail')}
      </Button>
    </form>
  );
}
