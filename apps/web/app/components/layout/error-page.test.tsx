import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { withI18n } from '~/test/i18n';
import { ErrorPage } from './error-page';

const refusal = (status: number) => ({ status, statusText: '', internal: false, data: '' });

describe('ErrorPage', () => {
  it('says the page was not found', async () => {
    const { container } = render(await withI18n(<ErrorPage error={refusal(404)} />));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/not found|find/i);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says that something is gone for good', async () => {
    render(await withI18n(<ErrorPage error={refusal(410)} />));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/no longer available/);
  });

  it.each([refusal(500), new Error('bug')])(
    'says something went wrong otherwise',
    async (error) => {
      render(await withI18n(<ErrorPage error={error} />));

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/wrong/i);
    },
  );
});
