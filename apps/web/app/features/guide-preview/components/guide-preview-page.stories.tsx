import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { guidePreview } from '~/test/guide-preview';
import { GuidePreviewPage } from './guide-preview-page';

const meta = {
  title: 'features/guide-preview/GuidePreviewPage',
  component: GuidePreviewPage,
  args: { guide: guidePreview() },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof GuidePreviewPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guide: Story = {};

export const Dark: Story = { globals: { theme: 'dark' } };

export const ForAdults: Story = { args: { guide: guidePreview({ isAdult: true }) } };

/** The photo of the cover may be missing for a while, and a budget may be older than its rate. */
export const WithoutCover: Story = {
  args: {
    guide: guidePreview({
      cover: null,
      hasBudgetTips: false,
      budget: { amountMinor: 190_000, currency: 'JPY', eurCents: null },
    }),
  },
};
