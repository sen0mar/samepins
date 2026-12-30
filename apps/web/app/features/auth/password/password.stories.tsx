import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ChangePasswordForm } from './change-password-form';
import { LinkSent } from './link-sent';
import { NewPasswordForm } from './new-password-form';
import { ResetPasswordCard } from './reset-password-card';

const meta = {
  title: 'features/auth/Password',
  component: NewPasswordForm,
  args: { onSubmit: fn(() => Promise.resolve()) },
} satisfies Meta<typeof NewPasswordForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NewPassword: Story = {};

export const ChangePassword: Story = { render: () => <ChangePasswordForm /> };

export const LinkOnItsWay: Story = { render: () => <LinkSent email="ana@example.com" /> };

export const ExpiredLink: Story = {
  render: () => (
    <ResetPasswordCard token={null} signInPath="/sign-in" forgotPath="/sign-in?forgot=1" />
  ),
};

export const ChangePasswordDark: Story = { ...ChangePassword, globals: { theme: 'dark' } };

export const ExpiredLinkDark: Story = { ...ExpiredLink, globals: { theme: 'dark' } };
