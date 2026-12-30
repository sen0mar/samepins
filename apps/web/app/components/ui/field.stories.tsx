import type { Meta, StoryObj } from '@storybook/react-vite';
import { Field } from './field';
import { Input } from './input';

const meta = {
  component: Field,
  args: {
    id: 'name',
    label: 'Name',
    hint: 'Other travellers see it.',
    children: (control) => <Input {...control} />,
  },
} satisfies Meta<typeof Field>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithError: Story = { args: { error: 'Enter a name of up to 60 characters.' } };

export const Dark: Story = { ...WithError, globals: { theme: 'dark' } };
