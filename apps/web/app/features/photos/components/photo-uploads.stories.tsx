import type { Meta, StoryObj } from '@storybook/react-vite';
import { guidePhoto } from '~/test/guide-preview';
import type { UploadItem, UploadQueue } from '..';
import { PhotoUploads } from '..';

const item = (name: string, state: UploadItem['state']): UploadItem => ({
  key: name,
  place: 'stop-1',
  name,
  state,
});

const ITEMS = [
  item('IMG_2041.jpg', {
    step: 'ready',
    photo: { id: 'ready', status: 'ready', picture: guidePhoto, gps: null },
  }),
  item('IMG_2042.HEIC', { step: 'converting' }),
  item('IMG_2043.jpg', { step: 'uploading', percent: 62 }),
  item('IMG_2044.jpg', { step: 'processing' }),
  item('IMG_2045_a_very_long_name_that_does_not_fit_on_a_small_phone.jpg', { step: 'waiting' }),
  item('IMG_2046.jpg', { step: 'failed', problem: { reason: 'sending', canRetry: true } }),
  item('holiday.mov', { step: 'failed', problem: { reason: 'not_a_photo', canRetry: false } }),
];

/** A queue that stands still. */
const showing = (
  items: readonly UploadItem[],
): Pick<UploadQueue, 'items' | 'subscribe' | 'add' | 'retry' | 'remove'> => ({
  items: () => items,
  subscribe: () => () => undefined,
  add: () => undefined,
  retry: () => undefined,
  remove: () => undefined,
});

const meta = {
  title: 'features/photos/PhotoUploads',
  component: PhotoUploads,
  args: { queue: showing(ITEMS), place: 'stop-1', room: 3 },
} satisfies Meta<typeof PhotoUploads>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { queue: showing([]), room: 10 } };

export const EachState: Story = {};

export const EachStateDark: Story = { globals: { theme: 'dark' } };

export const Full: Story = { args: { room: 0 } };
