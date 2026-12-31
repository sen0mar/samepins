import type { StorybookConfig } from '@storybook/react-vite';
import { MAP_PROXY } from '../dev-proxy';

// Every components/ui primitive and shared feature component, light + dark
// (docs/frontend/quality.md "Testing"). Deployed next to "How it's built" later.
export default {
  framework: '@storybook/react-vite',
  stories: ['../app/**/*.stories.tsx'],
  addons: ['@storybook/addon-a11y', '@storybook/addon-themes'],
  core: { disableTelemetry: true },
  // React Router's Vite plugin builds the app, not stories. Storybook ignores vite.config.ts' proxy.
  viteFinal: (config) => ({
    ...config,
    server: { ...config.server, proxy: MAP_PROXY },
    plugins: (config.plugins ?? []).flat().filter((plugin) => {
      const name = plugin && typeof plugin === 'object' && 'name' in plugin ? plugin.name : '';

      return !name.startsWith('react-router');
    }),
  }),
} satisfies StorybookConfig;
