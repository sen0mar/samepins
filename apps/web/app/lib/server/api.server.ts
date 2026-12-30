import { createApiClient, type ApiClient } from '~/lib/api';
import { serverConfig } from './config.server';

let client: ApiClient | undefined;

/** The API as the web pod reaches it, for server loaders. */
export function serverApi(): ApiClient {
  if (!client) {
    const config = serverConfig();

    client = createApiClient({
      baseUrl: config.API_INTERNAL_URL,
      validateResponses: config.NODE_ENV !== 'production',
    });
  }

  return client;
}
