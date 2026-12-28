// React Router's default browser entry (@react-router/dev), plus the errors of the page.
import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';
import { readErrorSettings, watchErrors } from './lib/error-tracking';

const report = watchErrors(readErrorSettings(document.documentElement));

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter
        onError={(error, { pattern }) => {
          report(error, { route: pattern });
        }}
      />
    </StrictMode>,
    {
      // React has repaired the page already. The usual cause is an extension that changed it, so this
      // stays in the visitor's console.
      onRecoverableError: (error) => {
        console.error(error);
      },
    },
  );
});
