import type { ErrorTracker } from '@samepins/error-tracking/server';
import type { ErrorSettings } from './error-settings';

type Report = ErrorTracker['report'];

export const watchErrors: (
  settings: ErrorSettings | undefined,
  load?: (settings: ErrorSettings) => Promise<Report>,
) => Report = () => () => undefined;
