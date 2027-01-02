import { z } from '../zod';

/** Nothing to tell: what matters is that it happened. */
export const doneSchema = z.object({ status: z.literal('ok') }).meta({ id: 'Done' });
