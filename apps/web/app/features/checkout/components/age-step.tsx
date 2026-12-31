import { zodResolver } from '@hookform/resolvers/zod';
import { setBirthDate } from '@samepins/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { FormProblem } from '~/components/ui/form-problem';
import { Input } from '~/components/ui/input';
import { browserApi } from '~/lib/api';
import { meQuery } from '~/lib/session';
import { useSubmit } from '~/lib/submit';
import { birthDateSchema } from '../api/buy-schema';

/** A guide with places for adults: asks the date of birth of whoever never gave it. */
export function AgeStep() {
  const { t } = useTranslation('checkout');
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(birthDateSchema),
    defaultValues: { birthDate: '' },
  });

  const { submit, submitting, problem } = useSubmit(async (body: { birthDate: string }) => {
    queryClient.setQueryData(meQuery.queryKey, await browserApi(setBirthDate, { body }));
    await queryClient.invalidateQueries({ queryKey: ['guide'] });
  });

  if (!me) return <p role="status">{t('loading')}</p>;
  if (me.isAdult === false) return <p>{t('age.tooYoung')}</p>;

  const isRefusedDate = problem?.messageKey === 'codes.VALIDATION_FAILED';
  const isWrong = Boolean(formState.errors.birthDate) || isRefusedDate;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <p>{t('age.body')}</p>
      <Field
        id="birth-date"
        label={t('age.label')}
        hint={t('age.hint')}
        error={isWrong ? t('age.invalid') : undefined}
      >
        {(field) => <Input type="date" autoComplete="bday" {...field} {...register('birthDate')} />}
      </Field>
      <FormProblem problem={isRefusedDate ? undefined : problem} />
      <Button type="submit" size="lg" disabled={submitting}>
        {t('age.button')}
      </Button>
    </form>
  );
}
