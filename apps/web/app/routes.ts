import { index, route, type RouteConfig } from '@react-router/dev/routes';

// English has no prefix; `/es`, `/it`, `/fr` share the same tree (docs/frontend/architecture.md "Routes").
export default [
  route(':lang?', 'routes/public/layout.tsx', [
    index('routes/public/home.tsx'),
    route('legal/:kind', 'routes/public/legal.tsx'),
  ]),
  route(':lang?', 'routes/auth/layout.tsx', { id: 'auth' }, [
    route('sign-in', 'routes/auth/sign-in.tsx'),
  ]),
] satisfies RouteConfig;
