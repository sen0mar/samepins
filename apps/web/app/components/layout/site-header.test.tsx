import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { withI18n } from '~/test/i18n';
import { SiteHeader } from './site-header';

describe('SiteHeader', () => {
  it('offers a skip link to the main content and names the site', async () => {
    const { container } = render(await withI18n(<SiteHeader />));

    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('banner')).toHaveTextContent('Samepins');
    expect(await axe(container)).toHaveNoViolations();
  });
});
