import type { Db } from '@samepins/db';
import { createWebhooksRepository } from './webhooks.repository';
import {
  createWebhooksService,
  type WebhooksService,
  type WebhooksServiceDeps,
} from './webhooks.service';

export { webhooksRouter } from './webhooks.routes';

export const createWebhooks = (
  deps: Omit<WebhooksServiceDeps, 'repo'> & { db: Db },
): WebhooksService => createWebhooksService({ ...deps, repo: createWebhooksRepository(deps.db) });
