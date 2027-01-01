import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { AppNav } from './app-nav';

const meta = {
  component: AppNav,
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={['/library']}>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof AppNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const InTheLibrary: Story = {};

export const Dark: Story = { globals: { theme: 'dark' } };
