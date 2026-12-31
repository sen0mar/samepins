import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { fn } from 'storybook/test';
import { createQueryClient } from '~/lib/query-client';
import { guidePreview } from '~/test/guide-preview';
import { guideViewer, refusedViewer } from '~/test/guide-viewer';
import { BuyForm } from './buy-form';

const meta = {
  title: 'features/checkout/BuyForm',
  component: BuyForm,
  args: { guide: guidePreview(), viewer: guideViewer(), language: 'en', leaveFor: fn() },
  decorators: [
    (Story) => (
      <QueryClientProvider client={createQueryClient()}>
        <div className="max-w-md">
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof BuyForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TestMode: Story = {};

export const RealMoney: Story = { args: { viewer: guideViewer({ isTest: false }) } };

export const FirstPurchase: Story = { args: { viewer: refusedViewer('residence_missing') } };

export const Dark: Story = { ...FirstPurchase, globals: { theme: 'dark' } };
