import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, WarehouseStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { StockQueryDto } from './dto/stock-query.dto';

@Injectable()
export class StockBalanceService {
  constructor(private readonly prisma: PrismaService) {}

  async listBalances(organizationId: string, query: StockQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const sortField = query.sort ?? 'updatedAt';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const where: Prisma.StockBalanceWhereInput = {
      organizationId,
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(query.variantId ? { variantId: query.variantId } : {}),
      ...(query.productId || search
        ? {
            variant: {
              ...(query.productId ? { productId: query.productId } : {}),
              ...(search
                ? {
                    OR: [
                      { sku: { contains: search.toUpperCase() } },
                      { name: { contains: search, mode: 'insensitive' } },
                      { barcode: { contains: search } },
                      {
                        product: {
                          name: { contains: search, mode: 'insensitive' },
                        },
                      },
                    ],
                  }
                : {}),
            },
          }
        : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stockBalance.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortField]: order },
        include: {
          warehouse: {
            select: { id: true, name: true, code: true, status: true },
          },
          variant: {
            select: {
              id: true,
              name: true,
              sku: true,
              barcode: true,
              minStock: true,
              sellingPrice: true,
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
      }),
      this.prisma.stockBalance.count({ where }),
    ]);

    const items = rows.map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      warehouseId: row.warehouseId,
      variantId: row.variantId,
      onHand: row.onHand.toFixed(3),
      updatedAt: row.updatedAt,
      warehouse: row.warehouse,
      variant: {
        ...row.variant,
        minStock: row.variant.minStock.toFixed(3),
        sellingPrice: row.variant.sellingPrice.toFixed(2),
      },
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getVariantBalances(organizationId: string, variantId: string) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: variantId,
        organizationId,
        deletedAt: null,
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            baseUnit: true,
            status: true,
          },
        },
        stockBalances: {
          where: {
            organizationId,
          },
          include: {
            warehouse: {
              select: { id: true, name: true, code: true, status: true },
            },
          },
          orderBy: {
            warehouse: { name: 'asc' },
          },
        },
      },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    let totalOnHand = new Prisma.Decimal(0);
    let activeWarehouseOnHand = new Prisma.Decimal(0);

    const balances = variant.stockBalances.map((b) => {
      totalOnHand = totalOnHand.plus(b.onHand);
      if (b.warehouse.status === WarehouseStatus.ACTIVE) {
        activeWarehouseOnHand = activeWarehouseOnHand.plus(b.onHand);
      }

      return {
        id: b.id,
        warehouseId: b.warehouseId,
        warehouse: b.warehouse,
        onHand: b.onHand.toFixed(3),
        updatedAt: b.updatedAt,
      };
    });

    const isLowStock =
      activeWarehouseOnHand.gt(0) &&
      activeWarehouseOnHand.lte(variant.minStock);
    const isOutOfStock = activeWarehouseOnHand.lte(0);

    return {
      variant: {
        id: variant.id,
        name: variant.name,
        sku: variant.sku,
        barcode: variant.barcode,
        minStock: variant.minStock.toFixed(3),
        sellingPrice: variant.sellingPrice.toFixed(2),
        isDefault: variant.isDefault,
        status: variant.status,
        product: variant.product,
      },
      totalOnHand: totalOnHand.toFixed(3),
      activeWarehouseOnHand: activeWarehouseOnHand.toFixed(3),
      stockStatus: isOutOfStock
        ? 'OUT_OF_STOCK'
        : isLowStock
          ? 'LOW_STOCK'
          : 'IN_STOCK',
      balances,
    };
  }
}
