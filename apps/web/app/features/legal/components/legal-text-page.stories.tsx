import type { Meta, StoryObj } from '@storybook/react-vite';
import { LegalTextPage } from './legal-text-page';

const meta = {
  component: LegalTextPage,
  args: {
    kind: 'terms',
    text: {
      id: '0198c0de-0000-7000-8000-00000000000a',
      kind: 'terms',
      version: 1,
      locale: 'en',
      body: 'Who we are.\n\n## Accounts\n\n- You are 15 or older.\n- One account each.',
      publishedAt: '2026-12-30T00:00:00.000Z',
    },
  },
} satisfies Meta<typeof LegalTextPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Terms: Story = {};

export const Dark: Story = { globals: { theme: 'dark' } };
