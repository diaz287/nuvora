import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import type {
  RecentMovementsQueryDto,
  StockAlertsQueryDto,
  StockAlertStatus,
} from './dto/overview-query.dto';

interface RawOverviewRow {
  totalProducts: number;
  totalVariants: number;
  totalWarehouses: number;
  totalStock: string;
  lowStockCount: number;
  outOfStockCount: number;
}

interface RawCountRow {
  total: number;
}

interface RawStockAlertRow {
  productId: string;
  productName: string;
  baseUnit: string;
  variantId: string;
  variantName: string;
  sku: string;
  minStock: string;
  totalOnHand: string;
  warehouseOnHand: string | null;
  stockStatus: StockAlertStatus;
}

interface RawWarehouseSummaryRow {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string | null;
  warehouseStatus: string;
  variantCountWithStock: number;
  trackedVariantCount: number;
  zeroBalanceVariantCount: number;
  totalOnHand: string;
}

@Injectable()
export class OverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(organizationId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<RawOverviewRow[]>(Prisma.sql`
          WITH active_products AS (
            SELECT p."id"
            FROM "products" p
            WHERE p."organizationId" = ${organizationId}
              AND p."deletedAt" IS NULL
              AND p."status" = 'ACTIVE'
          ),
          active_warehouses AS (
            SELECT w."id"
            FROM "warehouses" w
            WHERE w."organizationId" = ${organizationId}
              AND w."deletedAt" IS NULL
              AND w."status" = 'ACTIVE'
          ),
          variant_stock AS (
            SELECT
              v."id" AS "variantId",
              v."minStock"::numeric AS "minStock",
              COALESCE(SUM(sb."onHand"), 0)::numeric AS "totalOnHand"
            FROM "product_variants" v
            INNER JOIN active_products ap ON ap."id" = v."productId"
            LEFT JOIN "stock_balances" sb
              ON sb."organizationId" = v."organizationId"
             AND sb."variantId" = v."id"
             AND sb."warehouseId" IN (SELECT "id" FROM active_warehouses)
            WHERE v."organizationId" = ${organizationId}
              AND v."deletedAt" IS NULL
              AND v."status" = 'ACTIVE'
            GROUP BY v."id", v."minStock"
          )
          SELECT
            (SELECT COUNT(*)::int FROM active_products) AS "totalProducts",
            (SELECT COUNT(*)::int FROM variant_stock) AS "totalVariants",
            (SELECT COUNT(*)::int FROM active_warehouses) AS "totalWarehouses",
            ROUND(COALESCE((SELECT SUM("totalOnHand") FROM variant_stock), 0), 3)::text AS "totalStock",
            (
              SELECT COUNT(*)::int
              FROM variant_stock
              WHERE "totalOnHand" > 0 AND "totalOnHand" <= "minStock"
            ) AS "lowStockCount",
            (
              SELECT COUNT(*)::int
              FROM variant_stock
              WHERE "totalOnHand" <= 0
            ) AS "outOfStockCount"
        `);

        const row = rows[0];
        return {
          totalProducts: row?.totalProducts ?? 0,
          totalVariants: row?.totalVariants ?? 0,
          totalStock: row?.totalStock ?? '0.000',
          totalWarehouses: row?.totalWarehouses ?? 0,
          lowStockCount: row?.lowStockCount ?? 0,
          outOfStockCount: row?.outOfStockCount ?? 0,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );
  }

  async getStockAlerts(organizationId: string, query: StockAlertsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    const search = query.search?.trim();

    if (query.warehouseId) {
      const warehouse = await this.prisma.warehouse.findFirst({
        where: {
          id: query.warehouseId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!warehouse) {
        throw new NotFoundException('Warehouse not found in this organization');
      }
    }

    const conditions: Prisma.Sql[] = [
      query.status
        ? Prisma.sql`a."stockStatus" = ${query.status}`
        : Prisma.sql`a."stockStatus" IN ('LOW_STOCK', 'OUT_OF_STOCK')`,
    ];

    if (query.warehouseId) {
      conditions.push(Prisma.sql`a."hasWarehouseBalance" = TRUE`);
    }

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(Prisma.sql`(
        a."productName" ILIKE ${pattern}
        OR a."variantName" ILIKE ${pattern}
        OR a."sku" ILIKE ${pattern}
      )`);
    }

    const whereClause = Prisma.join(conditions, ' AND ');
    const warehouseBalanceJoin = query.warehouseId
      ? Prisma.sql`
          LEFT JOIN "stock_balances" wsb
            ON wsb."organizationId" = v."organizationId"
           AND wsb."variantId" = v."id"
           AND wsb."warehouseId" = ${query.warehouseId}
        `
      : Prisma.sql``;

    const warehouseSelect = query.warehouseId
      ? Prisma.sql`
          ROUND(MAX(wsb."onHand"), 3)::text AS "warehouseOnHand",
          BOOL_OR(wsb."id" IS NOT NULL) AS "hasWarehouseBalance",
        `
      : Prisma.sql`
          NULL::text AS "warehouseOnHand",
          FALSE AS "hasWarehouseBalance",
        `;

    const cte = Prisma.sql`
      WITH active_warehouses AS (
        SELECT w."id"
        FROM "warehouses" w
        WHERE w."organizationId" = ${organizationId}
          AND w."deletedAt" IS NULL
          AND w."status" = 'ACTIVE'
      ),
      variant_totals AS (
        SELECT
          p."id" AS "productId",
          p."name" AS "productName",
          p."baseUnit" AS "baseUnit",
          v."id" AS "variantId",
          v."name" AS "variantName",
          v."sku" AS "sku",
          v."minStock"::numeric AS "minStock",
          COALESCE(SUM(sb."onHand"), 0)::numeric AS "totalOnHand",
          ${warehouseSelect}
          CASE
            WHEN COALESCE(SUM(sb."onHand"), 0) <= 0 THEN 'OUT_OF_STOCK'
            WHEN COALESCE(SUM(sb."onHand"), 0) <= v."minStock" THEN 'LOW_STOCK'
            ELSE 'IN_STOCK'
          END AS "stockStatus"
        FROM "product_variants" v
        INNER JOIN "products" p
          ON p."id" = v."productId"
         AND p."organizationId" = v."organizationId"
         AND p."deletedAt" IS NULL
         AND p."status" = 'ACTIVE'
        LEFT JOIN "stock_balances" sb
          ON sb."organizationId" = v."organizationId"
         AND sb."variantId" = v."id"
         AND sb."warehouseId" IN (SELECT "id" FROM active_warehouses)
        ${warehouseBalanceJoin}
        WHERE v."organizationId" = ${organizationId}
          AND v."deletedAt" IS NULL
          AND v."status" = 'ACTIVE'
        GROUP BY p."id", p."name", p."baseUnit", v."id", v."name", v."sku", v."minStock"
      ),
      alerts AS (
        SELECT * FROM variant_totals
      )
    `;

    return this.prisma.$transaction(
      async (tx) => {
        const countRows = await tx.$queryRaw<RawCountRow[]>(Prisma.sql`
          ${cte}
          SELECT COUNT(*)::int AS "total"
          FROM alerts a
          WHERE ${whereClause}
        `);
        const total = countRows[0]?.total ?? 0;

        const rows = await tx.$queryRaw<RawStockAlertRow[]>(Prisma.sql`
          ${cte}
          SELECT
            a."productId",
            a."productName",
            a."baseUnit",
            a."variantId",
            a."variantName",
            a."sku",
            ROUND(a."minStock", 3)::text AS "minStock",
            ROUND(a."totalOnHand", 3)::text AS "totalOnHand",
            a."warehouseOnHand",
            a."stockStatus"
          FROM alerts a
          WHERE ${whereClause}
          ORDER BY
            CASE a."stockStatus" WHEN 'OUT_OF_STOCK' THEN 0 ELSE 1 END ASC,
            a."totalOnHand" ASC,
            a."sku" ASC,
            a."variantId" ASC
          LIMIT ${limit} OFFSET ${offset}
        `);

        return {
          items: rows.map((row) => ({
            productId: row.productId,
            productName: row.productName,
            baseUnit: row.baseUnit,
            variantId: row.variantId,
            variantName: row.variantName,
            sku: row.sku,
            minStock: row.minStock,
            totalOnHand: row.totalOnHand,
            ...(query.warehouseId
              ? { warehouseOnHand: row.warehouseOnHand ?? '0.000' }
              : {}),
            status: row.stockStatus,
          })),
          pagination: {
            page,
            limit,
            total,
            totalPages: total === 0 ? 0 : Math.ceil(total / limit),
          },
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );
  }

  async getRecentMovements(
    organizationId: string,
    query: RecentMovementsQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.StockMovementWhereInput = { organizationId };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          warehouse: {
            select: { id: true, name: true, code: true },
          },
          variant: {
            select: {
              id: true,
              name: true,
              sku: true,
              product: {
                select: { id: true, name: true, baseUnit: true },
              },
            },
          },
          createdBy: {
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        type: row.type,
        quantityDelta: row.quantityDelta.toFixed(3),
        balanceBefore: row.balanceBefore.toFixed(3),
        balanceAfter: row.balanceAfter.toFixed(3),
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        note: row.note,
        createdAt: row.createdAt,
        createdBy: row.createdBy,
        warehouse: row.warehouse,
        variant: {
          id: row.variant.id,
          name: row.variant.name,
          sku: row.variant.sku,
        },
        product: row.variant.product,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getWarehouseSummary(organizationId: string) {
    const rows = await this.prisma.$queryRaw<RawWarehouseSummaryRow[]>(
      Prisma.sql`
        SELECT
          w."id" AS "warehouseId",
          w."name" AS "warehouseName",
          w."code" AS "warehouseCode",
          w."status"::text AS "warehouseStatus",
          COUNT(DISTINCT CASE WHEN sb."onHand" > 0 THEN sb."variantId" END)::int AS "variantCountWithStock",
          COUNT(DISTINCT sb."variantId")::int AS "trackedVariantCount",
          COUNT(DISTINCT CASE WHEN sb."onHand" <= 0 THEN sb."variantId" END)::int AS "zeroBalanceVariantCount",
          ROUND(COALESCE(SUM(sb."onHand"), 0), 3)::text AS "totalOnHand"
        FROM "warehouses" w
        LEFT JOIN (
          SELECT sb_inner."organizationId", sb_inner."warehouseId", sb_inner."variantId", sb_inner."onHand"
          FROM "stock_balances" sb_inner
          INNER JOIN "product_variants" v
            ON v."id" = sb_inner."variantId"
           AND v."organizationId" = sb_inner."organizationId"
           AND v."deletedAt" IS NULL
           AND v."status" = 'ACTIVE'
          INNER JOIN "products" p
            ON p."id" = v."productId"
           AND p."organizationId" = v."organizationId"
           AND p."deletedAt" IS NULL
           AND p."status" = 'ACTIVE'
          WHERE sb_inner."organizationId" = ${organizationId}
        ) sb
          ON sb."organizationId" = w."organizationId"
         AND sb."warehouseId" = w."id"
        WHERE w."organizationId" = ${organizationId}
          AND w."deletedAt" IS NULL
          AND w."status" = 'ACTIVE'
        GROUP BY w."id", w."name", w."code", w."status"
        ORDER BY w."name" ASC, w."id" ASC
      `,
    );

    return {
      items: rows.map((row) => ({
        warehouseId: row.warehouseId,
        warehouseName: row.warehouseName,
        warehouseCode: row.warehouseCode,
        status: row.warehouseStatus,
        variantCountWithStock: row.variantCountWithStock,
        trackedVariantCount: row.trackedVariantCount,
        zeroBalanceVariantCount: row.zeroBalanceVariantCount,
        totalOnHand: row.totalOnHand,
      })),
    };
  }
}
