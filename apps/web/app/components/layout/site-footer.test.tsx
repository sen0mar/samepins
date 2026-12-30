import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { withI18n } from '~/test/i18n';
import { SiteFooter } from './site-footer';

it('links to the legal pages', async () => {
  const { container } = render(await withI18n(<SiteFooter />));

  expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/legal/terms');
  expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/legal/privacy');
  expect(await axe(container)).toHaveNoViolations();
});
