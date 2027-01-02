import { z } from '../zod';
import { defineContract } from './contract';

/** Public uptime check through CloudFront: the process answers and the database is reachable. */
export const getHealth = defineContract({
  method: 'get',
  path: '/api/health',
  auth: 'public',
  summary: 'Check that the API is up and can reach its database',
  response: z.object({ status: z.literal('ok') }).meta({ id: 'Health' }),
});
