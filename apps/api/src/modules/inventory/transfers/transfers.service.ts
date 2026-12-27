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
  StockTransferStatus,
  WarehouseStatus,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { StockEngineService } from '../stock/stock-engine.service';
import { StockIdempotencyService } from '../stock/stock-idempotency.service';
import type {
  ApplyStockMovementsResult,
  StockMovementInput,
} from '../stock/stock.types';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { UpdateTransferDto } from './dto/update-transfer.dto';
import { TransferItemDto } from './dto/transfer-item.dto';
import { UpdateTransferItemDto } from './dto/update-transfer-item.dto';
import { TransferQueryDto } from './dto/transfer-query.dto';

interface LockedTransferRow {
  id: string;
  organizationId: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  referenceNumber: string;
  status: StockTransferStatus;
  note: string | null;
}

const TRANSFER_LIST_INCLUDE = {
  sourceWarehouse: {
    select: { id: true, name: true, code: true, status: true },
  },
  destinationWarehouse: {
    select: { id: true, name: true, code: true, status: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  _count: {
    select: { items: true },
  },
} satisfies Prisma.StockTransferInclude;

const TRANSFER_DETAIL_INCLUDE = {
  sourceWarehouse: {
    select: { id: true, name: true, code: true, status: true },
  },
  destinationWarehouse: {
    select: { id: true, name: true, code: true, status: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  items: {
    orderBy: [{ createdAt: 'asc' as const }, { variantId: 'asc' as const }],
    include: {
      variant: {
        select: {
          id: true,
          name: true,
          sku: true,
          barcode: true,
          status: true,
          product: {
            select: {
              id: true,
              name: true,
              baseUnit: true,
              status: true,
            },
          },
        },
      },
      movements: {
        orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
        select: {
          id: true,
          warehouseId: true,
          variantId: true,
          type: true,
          quantityDelta: true,
          balanceBefore: true,
          balanceAfter: true,
          referenceType: true,
          referenceId: true,
          note: true,
          createdById: true,
          createdAt: true,
        },
      },
    },
  },
} satisfies Prisma.StockTransferInclude;

type TransferDetailPayload = Prisma.StockTransferGetPayload<{
  include: typeof TRANSFER_DETAIL_INCLUDE;
}>;

function formatTransferDetail(transfer: TransferDetailPayload) {
  return {
    id: transfer.id,
    organizationId: transfer.organizationId,
    sourceWarehouseId: transfer.sourceWarehouseId,
    destinationWarehouseId: transfer.destinationWarehouseId,
    referenceNumber: transfer.referenceNumber,
    status: transfer.status,
    note: transfer.note,
    createdById: transfer.createdById,
    createdAt: transfer.createdAt.toISOString(),
    completedAt: transfer.completedAt
      ? transfer.completedAt.toISOString()
      : null,
    sourceWarehouse: transfer.sourceWarehouse,
    destinationWarehouse: transfer.destinationWarehouse,
    createdBy: transfer.createdBy,
    items: transfer.items.map((item) => ({
      id: item.id,
      transferId: item.transferId,
      variantId: item.variantId,
      quantity: item.quantity.toFixed(3),
      createdAt: item.createdAt.toISOString(),
      variant: item.variant,
      movements: item.movements.map((mov) => ({
        ...mov,
        quantityDelta: mov.quantityDelta.toFixed(3),
        balanceBefore: mov.balanceBefore.toFixed(3),
        balanceAfter: mov.balanceAfter.toFixed(3),
        createdAt: mov.createdAt.toISOString(),
      })),
    })),
  };
}

export interface CompleteTransferResult {
  transfer: ReturnType<typeof formatTransferDetail>;
  movements: ApplyStockMovementsResult['movements'];
  balances: ApplyStockMovementsResult['balances'];
  replayed: boolean;
}

@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockEngine: StockEngineService,
    private readonly idempotency: StockIdempotencyService,
  ) {}

  private generateReferenceNumber(): string {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `TRF-${stamp}-${suffix}`;
  }

  private assertDifferentWarehouses(sourceId: string, destinationId: string) {
    if (sourceId === destinationId) {
      throw new BadRequestException(
        'Source and destination warehouses must be different',
      );
    }
  }

  private async lockTransfer(
    tx: Prisma.TransactionClient,
    organizationId: string,
    transferId: string,
  ): Promise<LockedTransferRow> {
    const rows = await tx.$queryRaw<LockedTransferRow[]>`
      SELECT
        "id",
        "organizationId",
        "sourceWarehouseId",
        "destinationWarehouseId",
        "referenceNumber",
        "status",
        "note"
      FROM "stock_transfers"
      WHERE "id" = ${transferId}
        AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const row = rows[0];
    if (!row) {
      throw new NotFoundException('Stock transfer not found');
    }
    return row;
  }

  private async validateActiveWarehouses(
    tx: Prisma.TransactionClient,
    organizationId: string,
    sourceWarehouseId: string,
    destinationWarehouseId: string,
  ): Promise<void> {
    const warehouses = await tx.warehouse.findMany({
      where: {
        organizationId,
        id: { in: [sourceWarehouseId, destinationWarehouseId] },
        deletedAt: null,
      },
      select: { id: true, name: true, status: true },
    });

    if (warehouses.length !== 2) {
      throw new NotFoundException(
        'One or both warehouses were not found in this organization',
      );
    }

    const inactive = warehouses.find(
      (w) => w.status !== WarehouseStatus.ACTIVE,
    );
    if (inactive) {
      throw new ConflictException(
        `Warehouse "${inactive.name}" is inactive and cannot be used in a stock transfer`,
      );
    }
  }

  private async validateActiveVariant(
    tx: Prisma.TransactionClient,
    organizationId: string,
    variantId: string,
  ): Promise<void> {
    const variant = await tx.productVariant.findFirst({
      where: {
        id: variantId,
        organizationId,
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

    if (!variant) {
      throw new NotFoundException(
        'Product variant not found in this organization',
      );
    }

    if (
      variant.status !== ProductVariantStatus.ACTIVE ||
      variant.product.deletedAt !== null ||
      variant.product.status !== ProductStatus.ACTIVE
    ) {
      throw new ConflictException(
        `Variant "${variant.sku}" or its product is archived and cannot be transferred`,
      );
    }
  }

  private async ensureUniqueReferenceNumber(
    tx: Prisma.TransactionClient,
    organizationId: string,
    referenceNumber: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await tx.stockTransfer.findFirst({
      where: {
        organizationId,
        referenceNumber,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Transfer reference number "${referenceNumber}" already exists`,
      );
    }
  }

  private parseDateRange(startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;

    if (start && Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid startDate value');
    }
    if (end && Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid endDate value');
    }
    if (start && end && start > end) {
      throw new BadRequestException(
        'startDate must be earlier than or equal to endDate',
      );
    }

    return { start, end };
  }

  async create(
    organizationId: string,
    userId: string,
    dto: CreateTransferDto,
  ) {
    this.assertDifferentWarehouses(
      dto.sourceWarehouseId,
      dto.destinationWarehouseId,
    );

    const referenceNumber =
      dto.referenceNumber?.trim().toUpperCase() ||
      this.generateReferenceNumber();

    return this.prisma.$transaction(async (tx) => {
      await this.validateActiveWarehouses(
        tx,
        organizationId,
        dto.sourceWarehouseId,
        dto.destinationWarehouseId,
      );

      await this.ensureUniqueReferenceNumber(
        tx,
        organizationId,
        referenceNumber,
      );

      const created = await tx.stockTransfer.create({
        data: {
          organizationId,
          sourceWarehouseId: dto.sourceWarehouseId,
          destinationWarehouseId: dto.destinationWarehouseId,
          referenceNumber,
          status: StockTransferStatus.DRAFT,
          note: dto.note?.trim() || null,
          createdById: userId,
        },
        include: TRANSFER_DETAIL_INCLUDE,
      });

      return formatTransferDetail(created);
    });
  }

  async findAll(organizationId: string, query: TransferQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const sortField = query.sort ?? 'createdAt';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const { start, end } = this.parseDateRange(query.startDate, query.endDate);

    const where: Prisma.StockTransferWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.sourceWarehouseId
        ? { sourceWarehouseId: query.sourceWarehouseId }
        : {}),
      ...(query.destinationWarehouseId
        ? { destinationWarehouseId: query.destinationWarehouseId }
        : {}),
      ...(start || end
        ? {
            createdAt: {
              ...(start ? { gte: start } : {}),
              ...(end ? { lte: end } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { referenceNumber: { contains: search, mode: 'insensitive' } },
              { note: { contains: search, mode: 'insensitive' } },
              {
                sourceWarehouse: {
                  name: { contains: search, mode: 'insensitive' },
                },
              },
              {
                destinationWarehouse: {
                  name: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.StockTransferOrderByWithRelationInput[] =
      sortField === 'createdAt'
        ? [{ createdAt: order }, { id: order }]
        : [{ [sortField]: order }, { createdAt: 'desc' }, { id: 'desc' }];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stockTransfer.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: TRANSFER_LIST_INCLUDE,
      }),
      this.prisma.stockTransfer.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        organizationId: row.organizationId,
        sourceWarehouseId: row.sourceWarehouseId,
        destinationWarehouseId: row.destinationWarehouseId,
        referenceNumber: row.referenceNumber,
        status: row.status,
        note: row.note,
        itemCount: row._count.items,
        createdById: row.createdById,
        createdAt: row.createdAt.toISOString(),
        completedAt: row.completedAt ? row.completedAt.toISOString() : null,
        sourceWarehouse: row.sourceWarehouse,
        destinationWarehouse: row.destinationWarehouse,
        createdBy: row.createdBy,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(organizationId: string, transferId: string) {
    const transfer = await this.prisma.stockTransfer.findFirst({
      where: {
        id: transferId,
        organizationId,
      },
      include: TRANSFER_DETAIL_INCLUDE,
    });

    if (!transfer) {
      throw new NotFoundException('Stock transfer not found');
    }

    return formatTransferDetail(transfer);
  }

  async update(
    organizationId: string,
    transferId: string,
    dto: UpdateTransferDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockTransfer(tx, organizationId, transferId);

      if (existing.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Only DRAFT transfers can be edited. Current status: ${existing.status}`,
        );
      }

      const nextSource = dto.sourceWarehouseId ?? existing.sourceWarehouseId;
      const nextDest =
        dto.destinationWarehouseId ?? existing.destinationWarehouseId;

      this.assertDifferentWarehouses(nextSource, nextDest);

      if (
        dto.sourceWarehouseId !== undefined ||
        dto.destinationWarehouseId !== undefined
      ) {
        await this.validateActiveWarehouses(
          tx,
          organizationId,
          nextSource,
          nextDest,
        );
      }

      const nextRef =
        dto.referenceNumber !== undefined
          ? dto.referenceNumber.trim().toUpperCase()
          : undefined;

      if (nextRef && nextRef !== existing.referenceNumber) {
        await this.ensureUniqueReferenceNumber(
          tx,
          organizationId,
          nextRef,
          existing.id,
        );
      }

      const updated = await tx.stockTransfer.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: {
          ...(dto.sourceWarehouseId !== undefined
            ? { sourceWarehouseId: dto.sourceWarehouseId }
            : {}),
          ...(dto.destinationWarehouseId !== undefined
            ? { destinationWarehouseId: dto.destinationWarehouseId }
            : {}),
          ...(nextRef !== undefined ? { referenceNumber: nextRef } : {}),
          ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
        },
        include: TRANSFER_DETAIL_INCLUDE,
      });

      return formatTransferDetail(updated);
    });
  }

  async addItem(
    organizationId: string,
    transferId: string,
    dto: TransferItemDto,
  ) {
    const quantity = this.stockEngine.parsePositiveQuantity(dto.quantity);

    return this.prisma.$transaction(async (tx) => {
      const transfer = await this.lockTransfer(tx, organizationId, transferId);

      if (transfer.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Cannot modify items of a transfer with status ${transfer.status}`,
        );
      }

      await this.validateActiveVariant(tx, organizationId, dto.variantId);

      const duplicate = await tx.stockTransferItem.findFirst({
        where: {
          organizationId,
          transferId: transfer.id,
          variantId: dto.variantId,
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          'This variant is already included in the transfer. Update the existing item quantity instead.',
        );
      }

      const item = await tx.stockTransferItem.create({
        data: {
          organizationId,
          transferId: transfer.id,
          variantId: dto.variantId,
          quantity,
        },
        include: {
          variant: {
            select: {
              id: true,
              name: true,
              sku: true,
              barcode: true,
              status: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  baseUnit: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      return {
        ...item,
        quantity: item.quantity.toFixed(3),
        createdAt: item.createdAt.toISOString(),
      };
    });
  }

  async updateItem(
    organizationId: string,
    transferId: string,
    itemId: string,
    dto: UpdateTransferItemDto,
  ) {
    const quantity = this.stockEngine.parsePositiveQuantity(dto.quantity);

    return this.prisma.$transaction(async (tx) => {
      const transfer = await this.lockTransfer(tx, organizationId, transferId);

      if (transfer.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Cannot modify items of a transfer with status ${transfer.status}`,
        );
      }

      const existing = await tx.stockTransferItem.findFirst({
        where: {
          id: itemId,
          transferId: transfer.id,
          organizationId,
        },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundException('Stock transfer item not found');
      }

      const updated = await tx.stockTransferItem.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: { quantity },
        include: {
          variant: {
            select: {
              id: true,
              name: true,
              sku: true,
              barcode: true,
              status: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  baseUnit: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      return {
        ...updated,
        quantity: updated.quantity.toFixed(3),
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }

  async removeItem(
    organizationId: string,
    transferId: string,
    itemId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const transfer = await this.lockTransfer(tx, organizationId, transferId);

      if (transfer.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Cannot remove items from a transfer with status ${transfer.status}`,
        );
      }

      const existing = await tx.stockTransferItem.findFirst({
        where: {
          id: itemId,
          transferId: transfer.id,
          organizationId,
        },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundException('Stock transfer item not found');
      }

      await tx.stockTransferItem.delete({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
      });

      return { deleted: true, id: existing.id };
    });
  }

  async complete(
    organizationId: string,
    userId: string,
    transferId: string,
    rawIdempotencyKey: string | undefined,
  ): Promise<CompleteTransferResult> {
    const normalizedKey = this.idempotency.normalizeKey(rawIdempotencyKey);
    if (!normalizedKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const operationType = 'STOCK_TRANSFER_COMPLETE';
    const requestHash = this.idempotency.hashRequest(operationType, {
      transferId,
    });

    return this.prisma.$transaction(async (tx) => {
      // 1. Atomically claim or replay the idempotency key for this transfer completion
      const claim =
        await this.idempotency.claimOrReplay<CompleteTransferResult>(
          tx,
          organizationId,
          normalizedKey,
          operationType,
          requestHash,
        );

      if (!claim.claimed && claim.cachedResponse) {
        return {
          ...claim.cachedResponse,
          replayed: true,
        };
      }

      // 2. Lock transfer header row to prevent concurrent completion/cancel/edit
      const transfer = await this.lockTransfer(tx, organizationId, transferId);

      if (transfer.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Only DRAFT transfers can be completed. Current status: ${transfer.status}`,
        );
      }

      this.assertDifferentWarehouses(
        transfer.sourceWarehouseId,
        transfer.destinationWarehouseId,
      );

      // 3. Load all items deterministically
      const items = await tx.stockTransferItem.findMany({
        where: {
          organizationId,
          transferId: transfer.id,
        },
        orderBy: [{ variantId: 'asc' }, { id: 'asc' }],
      });

      if (items.length === 0) {
        throw new BadRequestException(
          'Cannot complete an empty transfer. Add at least one item first.',
        );
      }

      // 4. Build exact 2 movements per item (TRANSFER_OUT + TRANSFER_IN)
      const movements: StockMovementInput[] = [];
      for (const item of items) {
        const qty = item.quantity.toFixed(3);
        movements.push({
          warehouseId: transfer.sourceWarehouseId,
          variantId: item.variantId,
          type: StockMovementType.TRANSFER_OUT,
          quantity: qty,
          transferItemId: item.id,
          referenceType: 'STOCK_TRANSFER',
          referenceId: transfer.referenceNumber,
          note: transfer.note || `Transfer out (${transfer.referenceNumber})`,
        });
        movements.push({
          warehouseId: transfer.destinationWarehouseId,
          variantId: item.variantId,
          type: StockMovementType.TRANSFER_IN,
          quantity: qty,
          transferItemId: item.id,
          referenceType: 'STOCK_TRANSFER',
          referenceId: transfer.referenceNumber,
          note: transfer.note || `Transfer in (${transfer.referenceNumber})`,
        });
      }

      // 5. Execute all movements via StockEngineService using the SAME transaction (existingTx).
      // StockEngineService handles active warehouse/variant validation, deterministic row-level
      // balance locking (preventing deadlocks), strict non-negative balance checks, and ledger creation.
      const engineResult = await this.stockEngine.applyMovements(
        {
          organizationId,
          createdById: userId,
          operationType: 'STOCK_TRANSFER',
          movements,
        },
        tx,
      );

      // 6. Mark transfer header as COMPLETED within the same transaction
      const completed = await tx.stockTransfer.update({
        where: {
          id_organizationId: {
            id: transfer.id,
            organizationId,
          },
        },
        data: {
          status: StockTransferStatus.COMPLETED,
          completedAt: new Date(),
        },
        include: TRANSFER_DETAIL_INCLUDE,
      });

      const response: CompleteTransferResult = {
        transfer: formatTransferDetail(completed),
        movements: engineResult.movements,
        balances: engineResult.balances,
        replayed: false,
      };

      // 7. Persist idempotency response atomically
      if (claim.keyId) {
        await this.idempotency.saveResponse(
          tx,
          organizationId,
          claim.keyId,
          response,
        );
      }

      return response;
    });
  }

  async cancel(organizationId: string, transferId: string) {
    return this.prisma.$transaction(async (tx) => {
      const transfer = await this.lockTransfer(tx, organizationId, transferId);

      if (transfer.status !== StockTransferStatus.DRAFT) {
        throw new ConflictException(
          `Only DRAFT transfers can be cancelled. Current status: ${transfer.status}`,
        );
      }

      const updated = await tx.stockTransfer.update({
        where: {
          id_organizationId: {
            id: transfer.id,
            organizationId,
          },
        },
        data: {
          status: StockTransferStatus.CANCELLED,
        },
        include: TRANSFER_DETAIL_INCLUDE,
      });

      return formatTransferDetail(updated);
    });
  }
}
