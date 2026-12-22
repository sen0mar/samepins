import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ApiStatus } from './api-status';

const meta = {
  component: ApiStatus,
  args: { health: { status: 'up' }, checking: false, onCheckAgain: fn() },
} satisfies Meta<typeof ApiStatus>;

export default meta;

type Story = StoryObj<typeof meta>;

const unreachable = {
  status: 'down',
  error: { messageKey: 'fallback.network', action: 'retry', requestId: undefined },
} as const;

const unavailable = {
  status: 'down',
  error: { messageKey: 'codes.SERVICE_UNAVAILABLE', action: 'retry', requestId: 'f3a9c1' },
} as const;

export const Up: Story = {};

export const Unreachable: Story = { args: { health: unreachable } };

export const Unavailable: Story = { args: { health: unavailable } };

export const Checking: Story = { args: { checking: true } };

export const UpDark: Story = { globals: { theme: 'dark' } };

export const UnavailableDark: Story = { args: { health: unavailable }, globals: { theme: 'dark' } };
