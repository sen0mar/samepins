import type { ReactNode } from 'react';
import type { ApiHealth } from '../api/load-api-status';

export interface ApiStatusProps {
  health: ApiHealth;
  checking: boolean;
  onCheckAgain: () => void;
}

/** The API's health as a badge (with the reason when down) and a button to ask again. */
export function ApiStatus(props: ApiStatusProps): ReactNode {
  throw new Error(`not implemented: ${props.health.status}`);
}
