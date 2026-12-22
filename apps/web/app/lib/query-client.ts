import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
}

/** The browser's one cache, shared by clientLoaders and components (never used on the server). */
export const browserQueryClient = createQueryClient();
