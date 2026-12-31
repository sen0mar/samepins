import type { Meta, StoryObj } from '@storybook/react-vite';
import { WorldMap } from '.';

const lisbon = { latitude: 38.7139, longitude: -9.1394, zoom: 13 };

// The squares, letters and icons come from samepins.com (vite.config.ts).
const meta = {
  title: 'features/map/WorldMap',
  component: WorldMap,
  args: { label: 'Map of Lisbon', view: lisbon, className: 'h-128 rounded-lg' },
} satisfies Meta<typeof WorldMap>;

export default meta;

type Story = StoryObj<typeof meta>;

export const City: Story = {};

export const CityDark: Story = { globals: { theme: 'dark' } };

export const Country: Story = {
  args: { label: 'Map of Japan', view: { latitude: 36.5, longitude: 138, zoom: 5 } },
};

export const World: Story = {
  args: { label: 'Map of the world', view: { latitude: 25, longitude: 10, zoom: 1.5 } },
};

/** The emergency switch: OpenFreeMap's map instead of ours. */
export const OtherService: Story = {
  args: { styleUrl: 'https://tiles.openfreemap.org/styles/liberty' },
};
