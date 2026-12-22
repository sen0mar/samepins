import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './badge';

const meta = {
  component: Badge,
  args: { children: 'Free preview' },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};

export const Trusted: Story = { args: { variant: 'trusted', children: 'Trusted seller' } };

export const Adult: Story = { args: { variant: 'adult', children: '18+' } };

export const Highlight: Story = { args: { variant: 'highlight', children: 'Sample' } };

export const Destructive: Story = { args: { variant: 'destructive', children: 'Removed' } };

export const Dark: Story = {
  args: { variant: 'trusted', children: 'Trusted seller' },
  globals: { theme: 'dark' },
};
