import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  ReconciliationQueryDto,
  type ReconciliationStatus,
} from './dto/reconciliation-query.dto';

export interface ReconciliationItem {
  warehouseId: string;
  warehouseName: string;
  variantId: string;
  variantName: string;
  sku: string;
  onHand: string;
  ledgerBalance: string;
  difference: string;
  status: ReconciliationStatus;
}

interface RawReconciliationRow {
  warehouseId: string;
  warehouseName: string;
  variantId: string;
  variantName: string;
  sku: string;
  onHand: string;
  ledgerBalance: string;
  difference: string;
  status: ReconciliationStatus;
}

interface RawCountRow {
  total: number;
}

@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  private buildCte(
    organizationId: string,
    filters: {
      warehouseId?: string;
      variantId?: string;
      productId?: string;
      status?: ReconciliationStatus;
    },
  ): { cte: Prisma.Sql; outerWhere: Prisma.Sql } {
    const balanceConditions: Prisma.Sql[] = [
      Prisma.sql`sb."organizationId" = ${organizationId}`,
    ];
    const ledgerConditions: Prisma.Sql[] = [
      Prisma.sql`sm."organizationId" = ${organizationId}`,
    ];

    if (filters.warehouseId) {
      balanceConditions.push(
        Prisma.sql`sb."warehouseId" = ${filters.warehouseId}`,
      );
      ledgerConditions.push(
        Prisma.sql`sm."warehouseId" = ${filters.warehouseId}`,
      );
    }

    if (filters.variantId) {
      balanceConditions.push(
        Prisma.sql`sb."variantId" = ${filters.variantId}`,
      );
      ledgerConditions.push(Prisma.sql`sm."variantId" = ${filters.variantId}`);
    }

    const outerConditions: Prisma.Sql[] = [Prisma.sql`TRUE`];
    if (filters.productId) {
      outerConditions.push(Prisma.sql`v."productId" = ${filters.productId}`);
    }
    if (filters.status) {
      outerConditions.push(Prisma.sql`c."status" = ${filters.status}`);
    }

    const cte = Prisma.sql`
      WITH balance_rows AS (
        SELECT
          sb."organizationId",
          sb."warehouseId",
          sb."variantId",
          sb."onHand"::numeric AS "onHand",
          TRUE AS "hasBalance"
        FROM "stock_balances" sb
        WHERE ${Prisma.join(balanceConditions, ' AND ')}
      ),
      ledger_rows AS (
        SELECT
          sm."organizationId",
          sm."warehouseId",
          sm."variantId",
          COALESCE(SUM(sm."quantityDelta"), 0)::numeric AS "ledgerBalance",
          TRUE AS "hasMovement"
        FROM "stock_movements" sm
        WHERE ${Prisma.join(ledgerConditions, ' AND ')}
        GROUP BY sm."organizationId", sm."warehouseId", sm."variantId"
      ),
      combined AS (
        SELECT
          COALESCE(b."organizationId", l."organizationId") AS "organizationId",
          COALESCE(b."warehouseId", l."warehouseId") AS "warehouseId",
          COALESCE(b."variantId", l."variantId") AS "variantId",
          COALESCE(b."onHand", 0)::numeric AS "onHand",
          COALESCE(l."ledgerBalance", 0)::numeric AS "ledgerBalance",
          (COALESCE(b."onHand", 0) - COALESCE(l."ledgerBalance", 0))::numeric AS "difference",
          CASE
            WHEN COALESCE(b."hasBalance", FALSE) = TRUE
              AND COALESCE(l."hasMovement", FALSE) = TRUE
              AND COALESCE(b."onHand", 0) = COALESCE(l."ledgerBalance", 0)
            THEN 'MATCH'
            ELSE 'MISMATCH'
          END AS "status"
        FROM balance_rows b
        FULL OUTER JOIN ledger_rows l
          ON b."organizationId" = l."organizationId"
         AND b."warehouseId" = l."warehouseId"
         AND b."variantId" = l."variantId"
      )
    `;

    return {
      cte,
      outerWhere: Prisma.join(outerConditions, ' AND '),
    };
  }

  async reconcile(organizationId: string, query: ReconciliationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const { cte, outerWhere } = this.buildCte(organizationId, {
      warehouseId: query.warehouseId,
      variantId: query.variantId,
      productId: query.productId,
      status: query.status,
    });

    return this.prisma.$transaction(
      async (tx) => {
        const countRows = await tx.$queryRaw<RawCountRow[]>(Prisma.sql`
          ${cte}
          SELECT COUNT(*)::int AS "total"
          FROM combined c
          INNER JOIN "warehouses" w
            ON w."id" = c."warehouseId" AND w."organizationId" = c."organizationId"
          INNER JOIN "product_variants" v
            ON v."id" = c."variantId" AND v."organizationId" = c."organizationId"
          WHERE ${outerWhere}
        `);

        const total = countRows[0]?.total ?? 0;

        const rows = await tx.$queryRaw<RawReconciliationRow[]>(Prisma.sql`
          ${cte}
          SELECT
            c."warehouseId",
            w."name" AS "warehouseName",
            c."variantId",
            v."name" AS "variantName",
            v."sku",
            ROUND(c."onHand", 3)::text AS "onHand",
            ROUND(c."ledgerBalance", 3)::text AS "ledgerBalance",
            ROUND(c."difference", 3)::text AS "difference",
            c."status"
          FROM combined c
          INNER JOIN "warehouses" w
            ON w."id" = c."warehouseId" AND w."organizationId" = c."organizationId"
          INNER JOIN "product_variants" v
            ON v."id" = c."variantId" AND v."organizationId" = c."organizationId"
          WHERE ${outerWhere}
          ORDER BY w."name" ASC, v."sku" ASC, c."warehouseId" ASC, c."variantId" ASC
          LIMIT ${limit} OFFSET ${offset}
        `);

        const items: ReconciliationItem[] = rows.map((row) => ({
          warehouseId: row.warehouseId,
          warehouseName: row.warehouseName,
          variantId: row.variantId,
          variantName: row.variantName,
          sku: row.sku,
          onHand: row.onHand,
          ledgerBalance: row.ledgerBalance,
          difference: row.difference,
          status: row.status,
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
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );
  }

  async reconcileVariant(
    organizationId: string,
    variantId: string,
    query: ReconciliationQueryDto,
  ) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: variantId,
        organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    return this.reconcile(organizationId, {
      ...query,
      variantId,
    });
  }
}
