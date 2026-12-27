import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { MovementQueryDto } from './dto/movement-query.dto';

const MOVEMENT_INCLUDE = {
  warehouse: {
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
    },
  },
  variant: {
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      product: {
        select: {
          id: true,
          name: true,
          baseUnit: true,
        },
      },
    },
  },
  createdBy: {
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
    },
  },
  transferItem: {
    select: {
      id: true,
      quantity: true,
      transfer: {
        select: {
          id: true,
          referenceNumber: true,
          status: true,
          completedAt: true,
          sourceWarehouse: {
            select: { id: true, name: true, code: true },
          },
          destinationWarehouse: {
            select: { id: true, name: true, code: true },
          },
        },
      },
    },
  },
} satisfies Prisma.StockMovementInclude;

type MovementWithRelations = Prisma.StockMovementGetPayload<{
  include: typeof MOVEMENT_INCLUDE;
}>;

function formatMovement(row: MovementWithRelations) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    warehouseId: row.warehouseId,
    variantId: row.variantId,
    transferItemId: row.transferItemId,
    type: row.type,
    quantityDelta: row.quantityDelta.toFixed(3),
    balanceBefore: row.balanceBefore.toFixed(3),
    balanceAfter: row.balanceAfter.toFixed(3),
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    note: row.note,
    createdById: row.createdById,
    createdAt: row.createdAt,
    warehouse: row.warehouse,
    variant: row.variant,
    createdBy: row.createdBy,
    transfer: row.transferItem
      ? {
          itemId: row.transferItem.id,
          quantity: row.transferItem.quantity.toFixed(3),
          ...row.transferItem.transfer,
        }
      : null,
  };
}

@Injectable()
export class MovementsService {
  constructor(private readonly prisma: PrismaService) {}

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
      throw new BadRequestException('startDate must be earlier than or equal to endDate');
    }

    return { start, end };
  }

  async findAll(organizationId: string, query: MovementQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const referenceType = query.referenceType?.trim();
    const referenceId = query.referenceId?.trim();
    const sortField = query.sort ?? 'createdAt';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const { start, end } = this.parseDateRange(query.startDate, query.endDate);

    const where: Prisma.StockMovementWhereInput = {
      organizationId,
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(query.variantId ? { variantId: query.variantId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(referenceType
        ? { referenceType: { equals: referenceType, mode: 'insensitive' } }
        : {}),
      ...(referenceId ? { referenceId } : {}),
      ...(query.createdById ? { createdById: query.createdById } : {}),
      ...(start || end
        ? {
            createdAt: {
              ...(start ? { gte: start } : {}),
              ...(end ? { lte: end } : {}),
            },
          }
        : {}),
      ...(query.productId
        ? {
            variant: {
              productId: query.productId,
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { note: { contains: search, mode: 'insensitive' } },
              { referenceId: { contains: search, mode: 'insensitive' } },
              { referenceType: { contains: search, mode: 'insensitive' } },
              {
                variant: {
                  OR: [
                    { sku: { contains: search.toUpperCase() } },
                    { name: { contains: search, mode: 'insensitive' } },
                    {
                      product: {
                        name: { contains: search, mode: 'insensitive' },
                      },
                    },
                  ],
                },
              },
              {
                warehouse: {
                  OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { code: { contains: search, mode: 'insensitive' } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.StockMovementOrderByWithRelationInput[] =
      sortField === 'createdAt'
        ? [{ createdAt: order }, { id: order }]
        : [{ [sortField]: order }, { createdAt: 'desc' }, { id: 'desc' }];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: MOVEMENT_INCLUDE,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      items: rows.map(formatMovement),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(organizationId: string, movementId: string) {
    const row = await this.prisma.stockMovement.findFirst({
      where: {
        id: movementId,
        organizationId,
      },
      include: MOVEMENT_INCLUDE,
    });

    if (!row) {
      throw new NotFoundException('Stock movement not found');
    }

    return formatMovement(row);
  }
}
