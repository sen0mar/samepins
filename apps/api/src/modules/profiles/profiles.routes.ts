import { getMe } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';

export function profilesRoutes(): ImplementedRoute[] {
  return [implement(getMe, ({ user }) => Promise.resolve(user))];
}
