import { index, route, type RouteConfig } from '@react-router/dev/routes';

// English has no prefix; `/es`, `/it`, `/fr` share the same tree (docs/frontend/architecture.md "Routes").
export default [
  route(':lang?', 'routes/public/layout.tsx', [
    index('routes/public/home.tsx'),
    route('g/:code/:slug?', 'routes/public/guide.tsx'),
    route('legal/:kind', 'routes/public/legal.tsx'),
  ]),
  route(':lang?', 'routes/auth/layout.tsx', { id: 'auth' }, [
    route('sign-in', 'routes/auth/sign-in.tsx'),
    route('reset-password', 'routes/auth/reset-password.tsx'),
  ]),
  route(':lang?', 'routes/app/signed-in-layout.tsx', { id: 'app' }, [
    route('account', 'routes/app/account-settings.tsx'),
    route('sell', 'routes/app/sell.tsx'),
    route('library', 'routes/app/library.tsx'),
    route('library/g/:code/:slug?', 'routes/app/reader.tsx'),
  ]),
] satisfies RouteConfig;
