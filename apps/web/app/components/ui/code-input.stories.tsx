import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { CodeInput } from './code-input';

const meta = {
  component: CodeInput,
  args: { 'aria-label': '6-digit code', digits: 6, value: '482', onChange: fn() },
} satisfies Meta<typeof CodeInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Typing: Story = {};

export const Wrong: Story = { args: { value: '482913', 'aria-invalid': true } };

export const Dark: Story = { globals: { theme: 'dark' } };
