import type { Meta, StoryObj } from '@storybook/react-vite';
import { HeaderAccount } from './header-account';

const meta = {
  component: HeaderAccount,
} satisfies Meta<typeof HeaderAccount>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Visitor: Story = {};

export const VisitorDark: Story = { globals: { theme: 'dark' } };
