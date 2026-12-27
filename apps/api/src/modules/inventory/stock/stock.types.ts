import type { StockMovementType } from '@prisma/client';

export interface StockMovementInput {
  warehouseId: string;
  variantId: string;
  type: StockMovementType;
  /**
   * Positive decimal quantity string (e.g. "10", "2.500").
   * Direction (+ or -) is derived strictly from `type`.
   */
  quantity: string;
  transferItemId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  note?: string | null;
}

export interface ApplyStockMovementsParams {
  organizationId: string;
  createdById: string;
  operationType: string;
  movements: StockMovementInput[];
  idempotencyKey?: string;
  /**
   * Optional canonical payload used to hash the request for idempotency.
   * Defaults to normalized `operationType` + `movements`.
   */
  requestPayload?: unknown;
}

export interface AppliedMovementSummary {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  transferItemId: string | null;
  type: StockMovementType;
  quantityDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdById: string;
  createdAt: string;
}

export interface UpdatedBalanceSummary {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  onHand: string;
}

export interface ApplyStockMovementsResult {
  movements: AppliedMovementSummary[];
  balances: UpdatedBalanceSummary[];
  replayed: boolean;
}

export const INBOUND_MOVEMENT_TYPES: ReadonlySet<StockMovementType> = new Set([
  'OPENING',
  'IN',
  'ADJUSTMENT_IN',
  'TRANSFER_IN',
  'SALE_RETURN',
]);

export const OUTBOUND_MOVEMENT_TYPES: ReadonlySet<StockMovementType> = new Set([
  'OUT',
  'ADJUSTMENT_OUT',
  'TRANSFER_OUT',
  'SALE',
]);
