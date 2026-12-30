import { getLegalText } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { LegalService } from './legal.service';

export function legalRoutes(legal: LegalService): ImplementedRoute[] {
  return [implement(getLegalText, ({ params, query }) => legal.current(params.kind, query.locale))];
}
