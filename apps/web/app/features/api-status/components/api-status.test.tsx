import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { withI18n } from '~/test/i18n';
import type { ApiHealth } from '../api/load-api-status';
import { ApiStatus, type ApiStatusProps } from './api-status';

const UP: ApiHealth = { status: 'up' };

const DOWN: ApiHealth = {
  status: 'down',
  error: { messageKey: 'codes.SERVICE_UNAVAILABLE', action: 'retry', requestId: 'abc123' },
};

const renderStatus = async (props: Partial<ApiStatusProps>) =>
  render(
    await withI18n(<ApiStatus health={UP} checking={false} onCheckAgain={vi.fn()} {...props} />),
  );

describe('ApiStatus', () => {
  it('says when the API is up', async () => {
    await renderStatus({ health: UP });

    expect(screen.getByRole('status')).toHaveTextContent('The API is up');
  });

  it('says when the API is down, why, and the request reference', async () => {
    await renderStatus({ health: DOWN });

    const status = screen.getByRole('status');

    expect(status).toHaveTextContent('The API can’t be reached');
    expect(status).toHaveTextContent('This isn’t available right now.');
    expect(status).toHaveTextContent('ref abc123');
  });

  it('asks again when the button is pressed', async () => {
    const onCheckAgain = vi.fn();
    await renderStatus({ onCheckAgain });

    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));

    expect(onCheckAgain).toHaveBeenCalledOnce();
  });

  it('disables the button while checking', async () => {
    await renderStatus({ checking: true });

    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  });

  it.each([UP, DOWN])('has no accessibility violations (%o)', async (health) => {
    const { container } = await renderStatus({ health });

    expect(await axe(container)).toHaveNoViolations();
  });
});
