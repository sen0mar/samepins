import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { CodeForm } from './code-form';
import { CreateAccountForm } from './create-account-form';
import { FinishForm } from './finish-form';
import { SignInForm } from './sign-in-form';

const nothing = fn(() => Promise.resolve());

const meta = {
  title: 'features/auth/SignIn',
  component: SignInForm,
  args: { forgotPath: '/sign-in?forgot=1', onSubmit: nothing },
} satisfies Meta<typeof SignInForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SignIn: Story = {};

export const CreateAccount: Story = {
  render: () => <CreateAccountForm onAccept={nothing} onSubmit={nothing} />,
};

export const EmailedCode: Story = {
  render: () => (
    <CodeForm email="ana@example.com" onConfirm={nothing} onResend={nothing} onOtherEmail={fn()} />
  ),
};

export const Finish: Story = {
  render: () => <FinishForm onAccept={nothing} onSubmit={nothing} />,
};

export const CreateAccountDark: Story = { ...CreateAccount, globals: { theme: 'dark' } };

export const EmailedCodeDark: Story = { ...EmailedCode, globals: { theme: 'dark' } };
