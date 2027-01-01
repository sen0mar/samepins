import type { SellerStatus } from '@samepins/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PublicDetailsNote } from './public-details-note';
import { SellIntro } from './sell-intro';
import { SellerProgress } from './seller-progress';
import { TestModeNotice } from './test-mode-notice';

type SellerAccount = NonNullable<SellerStatus['account']>;

const meta = {
  title: 'features/sellers/Sell',
  component: SellerProgress,
  args: { account: accountAt('complete'), language: 'en', leaveFor: fn() },
} satisfies Meta<typeof SellerProgress>;

export default meta;

type Story = StoryObj<typeof meta>;

function accountAt(onboardingStatus: SellerAccount['onboardingStatus']): SellerAccount {
  const isDone = onboardingStatus === 'complete';

  return { onboardingStatus, chargesEnabled: isDone, payoutsEnabled: isDone };
}

export const Done: Story = {};

export const Pending: Story = { args: { account: accountAt('pending') } };

export const ActionNeeded: Story = { args: { account: accountAt('action_needed') } };

export const Introduction: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <TestModeNotice />
      <SellIntro />
      <PublicDetailsNote />
    </div>
  ),
};

export const ActionNeededDark: Story = { ...ActionNeeded, globals: { theme: 'dark' } };
