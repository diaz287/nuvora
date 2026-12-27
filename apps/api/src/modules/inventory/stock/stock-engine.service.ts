import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProductStatus,
  ProductVariantStatus,
  StockMovementType,
  WarehouseStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { StockIdempotencyService } from './stock-idempotency.service';
import {
  INBOUND_MOVEMENT_TYPES,
  OUTBOUND_MOVEMENT_TYPES,
  type AppliedMovementSummary,
  type ApplyStockMovementsParams,
  type ApplyStockMovementsResult,
  type StockMovementInput,
  type UpdatedBalanceSummary,
} from './stock.types';

const POSITIVE_DECIMAL_3DP = /^\d+(\.\d{1,3})?$/;

interface BalanceKey {
  warehouseId: string;
  variantId: string;
}

interface LockedBalanceRow {
  id: string;
  warehouseId: string;
  variantId: string;
  onHand: Prisma.Decimal | string;
}

function compareLex(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function makeBalanceMapKey(warehouseId: string, variantId: string): string {
  return `${warehouseId}::${variantId}`;
}

@Injectable()
export class StockEngineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: StockIdempotencyService,
  ) {}

  parsePositiveQuantity(raw: string): Prisma.Decimal {
    const trimmed = raw?.trim();
    if (!trimmed || !POSITIVE_DECIMAL_3DP.test(trimmed)) {
      throw new BadRequestException(
        'Quantity must be a positive decimal string with up to 3 decimal places',
      );
    }

    const qty = new Prisma.Decimal(trimmed);
    if (qty.lte(0)) {
      throw new BadRequestException('Quantity must be greater than zero');
    }
    return qty;
  }

  private computeSignedDelta(
    movement: StockMovementInput,
  ): Prisma.Decimal {
    const qty = this.parsePositiveQuantity(movement.quantity);
    if (INBOUND_MOVEMENT_TYPES.has(movement.type)) {
      return qty;
    }
    if (OUTBOUND_MOVEMENT_TYPES.has(movement.type)) {
      return qty.neg();
    }
    throw new BadRequestException(
      `Unsupported stock movement type: ${movement.type}`,
    );
  }

  private sortUniqueBalanceKeys(movements: StockMovementInput[]): BalanceKey[] {
    const map = new Map<string, BalanceKey>();
    for (const m of movements) {
      const k = makeBalanceMapKey(m.warehouseId, m.variantId);
      if (!map.has(k)) {
        map.set(k, { warehouseId: m.warehouseId, variantId: m.variantId });
      }
    }

    return [...map.values()].sort((a, b) => {
      const whCmp = compareLex(a.warehouseId, b.warehouseId);
      if (whCmp !== 0) return whCmp;
      return compareLex(a.variantId, b.variantId);
    });
  }

  private async validateWarehousesAndVariants(
    tx: Prisma.TransactionClient,
    organizationId: string,
    keys: BalanceKey[],
  ): Promise<void> {
    const warehouseIds = [...new Set(keys.map((k) => k.warehouseId))];
    const variantIds = [...new Set(keys.map((k) => k.variantId))];

    const warehouses = await tx.warehouse.findMany({
      where: {
        organizationId,
        id: { in: warehouseIds },
        deletedAt: null,
      },
      select: { id: true, status: true, name: true },
    });

    if (warehouses.length !== warehouseIds.length) {
      throw new NotFoundException(
        'One or more warehouses were not found in this organization',
      );
    }

    const inactiveWarehouse = warehouses.find(
      (w) => w.status !== WarehouseStatus.ACTIVE,
    );
    if (inactiveWarehouse) {
      throw new ConflictException(
        `Warehouse "${inactiveWarehouse.name}" is inactive and cannot accept stock movements`,
      );
    }

    const variants = await tx.productVariant.findMany({
      where: {
        organizationId,
        id: { in: variantIds },
        deletedAt: null,
      },
      select: {
        id: true,
        sku: true,
        status: true,
        product: {
          select: { status: true, deletedAt: true },
        },
      },
    });

    if (variants.length !== variantIds.length) {
      throw new NotFoundException(
        'One or more product variants were not found in this organization',
      );
    }

    const archivedVariant = variants.find(
      (v) =>
        v.status !== ProductVariantStatus.ACTIVE ||
        v.product.deletedAt !== null ||
        v.product.status !== ProductStatus.ACTIVE,
    );
    if (archivedVariant) {
      throw new ConflictException(
        `Variant "${archivedVariant.sku}" or its product is archived and cannot accept stock movements`,
      );
    }
  }

  private async ensureAndLockBalances(
    tx: Prisma.TransactionClient,
    organizationId: string,
    sortedKeys: BalanceKey[],
  ): Promise<Map<string, { id: string; onHand: Prisma.Decimal }>> {
    // Step 1: Ensure every (organizationId, warehouseId, variantId) row exists
    // in deterministic sorted order to avoid deadlocks.
    for (const key of sortedKeys) {
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "stock_balances" (
          "id",
          "organizationId",
          "warehouseId",
          "variantId",
          "onHand",
          "updatedAt"
        )
        VALUES (${id}, ${organizationId}, ${key.warehouseId}, ${key.variantId}, 0, NOW())
        ON CONFLICT ("organizationId", "warehouseId", "variantId") DO NOTHING
      `;
    }

    // Step 2: Acquire row-level FOR UPDATE locks in the exact same deterministic order.
    const locked = new Map<string, { id: string; onHand: Prisma.Decimal }>();
    for (const key of sortedKeys) {
      const rows = await tx.$queryRaw<LockedBalanceRow[]>`
        SELECT "id", "warehouseId", "variantId", "onHand"
        FROM "stock_balances"
        WHERE "organizationId" = ${organizationId}
          AND "warehouseId" = ${key.warehouseId}
          AND "variantId" = ${key.variantId}
        FOR UPDATE
      `;

      const row = rows[0];
      if (!row) {
        throw new ConflictException(
          'Unable to acquire stock balance lock. Please retry.',
        );
      }

      locked.set(makeBalanceMapKey(row.warehouseId, row.variantId), {
        id: row.id,
        onHand: new Prisma.Decimal(row.onHand.toString()),
      });
    }

    return locked;
  }

  /**
   * Executes one or more stock movements atomically.
   *
   * Pass `existingTx` when composing inside a parent transaction (e.g., StockTransfer completion
   * or Invoice confirmation). Otherwise a dedicated Prisma transaction is opened.
   */
  async applyMovements(
    params: ApplyStockMovementsParams,
    existingTx?: Prisma.TransactionClient,
  ): Promise<ApplyStockMovementsResult> {
    if (!params.movements || params.movements.length === 0) {
      throw new BadRequestException('At least one stock movement is required');
    }

    const execute = async (
      tx: Prisma.TransactionClient,
    ): Promise<ApplyStockMovementsResult> => {
      // Compute signed Decimal deltas before touching the database or idempotency key
      const prepared = params.movements.map((movement) => ({
        movement,
        delta: this.computeSignedDelta(movement),
      }));

      const normalizedKey = this.idempotency.normalizeKey(params.idempotencyKey);
      let claimedKeyId: string | undefined;

      if (normalizedKey) {
        const hashPayload =
          params.requestPayload !== undefined
            ? params.requestPayload
            : prepared.map(({ movement, delta }) => ({
                warehouseId: movement.warehouseId,
                variantId: movement.variantId,
                type: movement.type,
                quantity: delta.abs().toFixed(3),
                transferItemId: movement.transferItemId ?? null,
                referenceType: movement.referenceType ?? null,
                referenceId: movement.referenceId ?? null,
                note: movement.note?.trim() || null,
              }));

        const requestHash = this.idempotency.hashRequest(
          params.operationType,
          hashPayload,
        );

        const claim =
          await this.idempotency.claimOrReplay<ApplyStockMovementsResult>(
            tx,
            params.organizationId,
            normalizedKey,
            params.operationType,
            requestHash,
          );

        if (!claim.claimed && claim.cachedResponse) {
          return {
            ...claim.cachedResponse,
            replayed: true,
          };
        }

        claimedKeyId = claim.keyId;
      }

      // Validate actor membership in organization
      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: params.createdById,
            organizationId: params.organizationId,
          },
        },
        select: { id: true },
      });

      if (!membership) {
        throw new ConflictException(
          'Actor is not a member of this organization',
        );
      }

      const sortedKeys = this.sortUniqueBalanceKeys(params.movements);
      await this.validateWarehousesAndVariants(
        tx,
        params.organizationId,
        sortedKeys,
      );

      const lockedBalances = await this.ensureAndLockBalances(
        tx,
        params.organizationId,
        sortedKeys,
      );

      const createdMovements: AppliedMovementSummary[] = [];
      const touchedBalanceKeys = new Set<string>();
      const seenOpeningKeys = new Set<string>();

      for (const { movement, delta } of prepared) {
        const mapKey = makeBalanceMapKey(
          movement.warehouseId,
          movement.variantId,
        );
        const current = lockedBalances.get(mapKey);
        if (!current) {
          throw new ConflictException(
            'Locked stock balance state missing during mutation',
          );
        }

        if (movement.type === StockMovementType.OPENING) {
          if (seenOpeningKeys.has(mapKey)) {
            throw new ConflictException(
              'Opening stock has already been recorded for this warehouse and variant. Use stock adjustment instead.',
            );
          }

          const existingOpening = await tx.stockMovement.findFirst({
            where: {
              organizationId: params.organizationId,
              warehouseId: movement.warehouseId,
              variantId: movement.variantId,
              type: StockMovementType.OPENING,
            },
            select: { id: true },
          });

          if (existingOpening) {
            throw new ConflictException(
              'Opening stock has already been recorded for this warehouse and variant. Use stock adjustment instead.',
            );
          }

          seenOpeningKeys.add(mapKey);
        }

        const balanceBefore = current.onHand;
        const balanceAfter = balanceBefore.plus(delta);

        if (balanceAfter.isNegative()) {
          throw new ConflictException(
            `Insufficient stock. Available: ${balanceBefore.toFixed(3)}, requested deduction: ${delta.abs().toFixed(3)}`,
          );
        }

        current.onHand = balanceAfter;
        touchedBalanceKeys.add(mapKey);

        const created = await tx.stockMovement.create({
          data: {
            organizationId: params.organizationId,
            warehouseId: movement.warehouseId,
            variantId: movement.variantId,
            transferItemId: movement.transferItemId ?? null,
            type: movement.type,
            quantityDelta: delta,
            balanceBefore,
            balanceAfter,
            referenceType: movement.referenceType ?? null,
            referenceId: movement.referenceId ?? null,
            note: movement.note?.trim() || null,
            createdById: params.createdById,
          },
        });

        createdMovements.push({
          id: created.id,
          organizationId: created.organizationId,
          warehouseId: created.warehouseId,
          variantId: created.variantId,
          transferItemId: created.transferItemId,
          type: created.type,
          quantityDelta: created.quantityDelta.toFixed(3),
          balanceBefore: created.balanceBefore.toFixed(3),
          balanceAfter: created.balanceAfter.toFixed(3),
          referenceType: created.referenceType,
          referenceId: created.referenceId,
          note: created.note,
          createdById: created.createdById,
          createdAt: created.createdAt.toISOString(),
        });
      }

      const updatedBalances: UpdatedBalanceSummary[] = [];
      for (const key of sortedKeys) {
        const mapKey = makeBalanceMapKey(key.warehouseId, key.variantId);
        if (!touchedBalanceKeys.has(mapKey)) continue;

        const state = lockedBalances.get(mapKey)!;
        const updated = await tx.stockBalance.update({
          where: {
            organizationId_warehouseId_variantId: {
              organizationId: params.organizationId,
              warehouseId: key.warehouseId,
              variantId: key.variantId,
            },
          },
          data: {
            onHand: state.onHand,
          },
        });

        updatedBalances.push({
          id: updated.id,
          organizationId: updated.organizationId,
          warehouseId: updated.warehouseId,
          variantId: updated.variantId,
          onHand: updated.onHand.toFixed(3),
        });
      }

      const result: ApplyStockMovementsResult = {
        movements: createdMovements,
        balances: updatedBalances,
        replayed: false,
      };

      if (claimedKeyId) {
        await this.idempotency.saveResponse(
          tx,
          params.organizationId,
          claimedKeyId,
          result,
        );
      }

      return result;
    };

    if (existingTx) {
      return execute(existingTx);
    }

    return this.prisma.$transaction(execute);
  }
}
