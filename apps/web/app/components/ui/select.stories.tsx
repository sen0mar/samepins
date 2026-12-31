import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './select';

const meta = {
  component: Select,
  args: {
    'aria-label': 'Country',
    defaultValue: 'ES',
    children: (
      <>
        <option value="ES">Spain</option>
        <option value="FR">France</option>
      </>
    ),
  },
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invalid: Story = { args: { 'aria-invalid': true } };

export const Dark: Story = { globals: { theme: 'dark' } };
