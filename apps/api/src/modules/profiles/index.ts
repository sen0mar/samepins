import type { Db } from '@samepins/db';
import { createProfilesRepository } from './profiles.repository';
import { createProfilesService, type ProfilesService } from './profiles.service';

export { profilesRoutes } from './profiles.routes';
export { suspended, type Consent, type ProfilesService } from './profiles.service';

export const createProfiles = (db: Db): ProfilesService =>
  createProfilesService({ repo: createProfilesRepository(db) });
