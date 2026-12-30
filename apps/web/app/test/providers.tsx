import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '~/lib/query-client';
import { withI18n } from './i18n';

/** Wraps a component with English texts and, unless told otherwise, an empty cache of its own. */
export const withProviders = (ui: ReactNode, cache = createQueryClient()): Promise<ReactNode> =>
  withI18n(<QueryClientProvider client={cache}>{ui}</QueryClientProvider>);
