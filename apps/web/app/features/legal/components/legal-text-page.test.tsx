import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { withI18n } from '~/test/i18n';
import { LegalTextPage } from './legal-text-page';

const text = {
  id: '0198c0de-0000-7000-8000-00000000000a',
  kind: 'terms',
  version: 1,
  locale: 'en',
  body: 'Who we are.\n\n## Accounts\n\n- You are 15 or older.\n- One account each.\n\nThe end.',
  publishedAt: '2026-12-30T23:30:00.000Z',
} as const;

describe('LegalTextPage', () => {
  it('shows the text with its headings and lists, its version, and that it is a draft', async () => {
    const { container } = render(await withI18n(<LegalTextPage kind="terms" text={text} />));

    expect(screen.getByRole('heading', { level: 1, name: 'Terms' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Accounts' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('The end.')).toBeInTheDocument();
    expect(screen.getByText('Version 1, December 30, 2026')).toBeInTheDocument();
    expect(screen.getByText(/This is a draft/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
