import { getHealth } from './health';

export { defineContract, type HttpMethod, type RouteAuth, type RouteContract } from './contract';
export { getHealth } from './health';

/** Every route contract, for the OpenAPI document. */
export const allContracts = [getHealth];
