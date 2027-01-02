import { checkAnswer, createApiClient, type ApiClient } from '~/lib/api';
import { serverConfig } from './config.server';

let client: ApiClient | undefined;

/** The API as the web pod reaches it, for server loaders. */
export function serverApi(): ApiClient {
  client ??= createApiClient({ baseUrl: serverConfig().API_INTERNAL_URL, checkAnswer });

  return client;
}
