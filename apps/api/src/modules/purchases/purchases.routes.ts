import { getPurchase } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { PurchasesService } from './purchases.service';

export function purchasesRoutes(purchases: PurchasesService): ImplementedRoute[] {
  return [implement(getPurchase, ({ params, user }) => purchases.stateOf(params.id, user.id))];
}
