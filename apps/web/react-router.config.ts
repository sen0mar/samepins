import type { Config } from '@react-router/dev/config';

export default {
  ssr: true,
  // Load every route with the first page: after a deploy, an old page asking for
  // `/__manifest` could reach a newer server and fail (docs/frontend/overview.md).
  routeDiscovery: { mode: 'initial' },
} satisfies Config;
