import type { BoughtGuide } from '@samepins/shared';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { expect, it } from 'vitest';
import { boughtGuide } from '~/test/full-guide';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { LibraryPage } from '..';

const LIBRARY = '*/api/v1/library';

const open = async () =>
  render(
    await withProviders(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    ),
  );

const answer = (...guides: BoughtGuide[]) => {
  server.use(http.get(LIBRARY, () => HttpResponse.json({ guides })));
};

it('shows every bought guide and leads to it, also when it is no longer sold', async () => {
  answer(boughtGuide(), boughtGuide({ code: 'LisbonTrip', title: 'Lisbon', isOnSale: false }));
  const { container } = await open();

  const [japan, lisbon] = await screen.findAllByRole('link');
  expect(japan).toHaveAttribute('href', '/library/g/JapanTrip9/9-days-in-japan-on-a-budget');
  expect(japan).toHaveTextContent('by Maya · 3 days');
  expect(japan).toHaveTextContent('Bought on January 1, 2027');
  expect(japan).not.toHaveTextContent('No longer sold');
  expect(lisbon).toHaveTextContent('No longer sold: yours to keep');
  expect(await axe(container)).toHaveNoViolations();
});

it('says what comes here when nothing was bought yet', async () => {
  answer();
  await open();

  expect(await screen.findByText('No guides yet')).toBeVisible();
});

it('says what went wrong', async () => {
  server.use(http.get(LIBRARY, () => problem(404, 'NOT_FOUND')));
  await open();

  expect(await screen.findByRole('alert')).toBeVisible();
});
