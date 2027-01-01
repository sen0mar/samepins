import { QueryClientProvider } from '@tanstack/react-query';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';
import { createQueryClient } from '~/lib/query-client';
import { boughtGuide, fullGuide } from '~/test/full-guide';
import { Reader } from './components/reader';
import { LibraryCard } from './library/library-card';

const meta = {
  title: 'features/reader/Reader',
  component: Reader,
  args: { guide: fullGuide() },
} satisfies Meta<typeof Reader>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The open day comes from the address. */
const at = (search: string): Pick<Story, 'decorators'> => ({
  decorators: [
    (Story) => (
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={[`/library/g/JapanTrip9/japan${search}`]}>
          <Story />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  ],
});

export const WholeTrip: Story = at('');

export const OneDay: Story = at('?day=1');

export const OneDayDark: Story = { ...OneDay, globals: { theme: 'dark' } };

export const InTheLibrary: Story = {
  ...at(''),
  render: () => (
    <div className="grid max-w-2xl grid-cols-2 gap-5">
      <LibraryCard guide={boughtGuide()} />
      <LibraryCard guide={boughtGuide({ cover: null, isOnSale: false })} />
    </div>
  ),
};

export const InTheLibraryDark: Story = { ...InTheLibrary, globals: { theme: 'dark' } };
