import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { withI18n } from '~/test/i18n';
import { AppNav } from './app-nav';

it('leads to the pages of an account, and says which one is open', async () => {
  const { container } = render(
    await withI18n(
      <MemoryRouter initialEntries={['/library/g/JapanTrip9/9-days-in-japan']}>
        <AppNav />
      </MemoryRouter>,
    ),
  );

  const links = screen.getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual(['/library', '/sell', '/account']);
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['page', null, null]);
  expect(await axe(container)).toHaveNoViolations();
});
