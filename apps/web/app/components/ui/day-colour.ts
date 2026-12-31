const DAY_COLOURS = [
  'bg-day-1',
  'bg-day-2',
  'bg-day-3',
  'bg-day-4',
  'bg-day-5',
  'bg-day-6',
  'bg-day-7',
  'bg-day-8',
];

/** A day has the same colour in the list and on the map. The ninth starts again with the first. */
export const dayColour = (day: number) => DAY_COLOURS[(day - 1) % DAY_COLOURS.length];
