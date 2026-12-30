import { getMe, setBirthDate } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { ProfilesService } from './profiles.service';

export function profilesRoutes(profiles: ProfilesService): ImplementedRoute[] {
  return [
    implement(getMe, ({ user }) => Promise.resolve(user)),
    implement(setBirthDate, ({ user, body }) => profiles.setBirthDate(user, body.birthDate)),
  ];
}
