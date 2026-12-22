import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { withI18n } from '~/test/i18n';
import { ErrorPage } from './error-page';

describe('ErrorPage', () => {
  it('says the page was not found', async () => {
    const { container } = render(await withI18n(<ErrorPage notFound />));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/not found|find/i);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says something went wrong otherwise', async () => {
    render(await withI18n(<ErrorPage notFound={false} />));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/wrong/i);
  });
});
