import '../app/app.css';
import { loadResources, NAMESPACES } from '@samepins/i18n';
import { withThemeByClassName } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from '../app/lib/i18n';

/** The widths the overflow test checks (docs/frontend/platform.md "Responsive scaling"). */
const WIDTHS = [320, 360, 390, 768, 1024, 1440, 1920, 2560, 3840];

const viewports = Object.fromEntries(
  WIDTHS.map((width) => [
    `w${String(width)}`,
    { name: `${String(width)} px`, styles: { width: `${String(width)}px`, height: '900px' } },
  ]),
);

export default {
  parameters: {
    viewport: { options: viewports },
    a11y: { test: 'error' },
  },
  loaders: [async () => ({ i18n: createI18n('en', await loadResources('en', NAMESPACES)) })],
  decorators: [
    withThemeByClassName({
      themes: { light: '', dark: 'dark' },
      defaultTheme: 'light',
      parentSelector: 'html',
    }),
    (Story, { loaded, globals }) => {
      // Set before rendering (the addon sets it after), so the a11y scan sees the right theme.
      document.documentElement.classList.toggle('dark', globals['theme'] === 'dark');

      return (
        <I18nextProvider i18n={loaded['i18n'] as ReturnType<typeof createI18n>}>
          <div className="bg-background p-6 text-foreground">
            <Story />
          </div>
        </I18nextProvider>
      );
    },
  ],
} satisfies Preview;
