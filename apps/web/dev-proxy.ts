const site = { target: 'https://samepins.com', changeOrigin: true };

/** The map's squares, letters and icons: `pnpm dev` and Storybook show those of the real site. */
export const MAP_PROXY = { '/tiles': site, '/assets/map': site };
