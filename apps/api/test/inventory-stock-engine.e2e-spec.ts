import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  OrganizationRole,
  StockMovementType,
  WarehouseStatus,
} from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { StockEngineService } from '../src/modules/inventory/stock/stock-engine.service';

describe('Inventory Phase 3.3A: Stock Engine Core — Real PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let stockEngine: StockEngineService;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let userAId = '';
  let userBId = '';
  let whA1Id = '';
  let whA2Id = '';
  let whB1Id = '';
  let varAId = '';
  let varBId = '';
  let createdMovementId = '';

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    stockEngine = moduleRef.get(StockEngineService);
    await prisma.$connect();

    const [orgA, orgB] = await Promise.all([
      prisma.organization.create({
        data: { name: 'Engine Org A', slug: `engine-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Engine Org B', slug: `engine-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Engine Owner A',
          email: `engine-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Engine Owner B',
          email: `engine-owner-b-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgBId,
        },
      }),
    ]);
    userAId = userA.id;
    userBId = userB.id;

    await prisma.membership.createMany({
      data: [
        { userId: userAId, organizationId: orgAId, role: OrganizationRole.OWNER },
        { userId: userBId, organizationId: orgBId, role: OrganizationRole.OWNER },
      ],
    });

    const [whA1, whA2, whB1] = await Promise.all([
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Main WH',
          code: 'MAIN',
          status: WarehouseStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Branch WH',
          code: 'BR',
          status: WarehouseStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          organizationId: orgBId,
          name: 'Org B WH',
          code: 'MAIN',
          status: WarehouseStatus.ACTIVE,
        },
      }),
    ]);
    whA1Id = whA1.id;
    whA2Id = whA2.id;
    whB1Id = whB1.id;

    const prodA = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Engine Product A',
        baseUnit: 'kg',
        variants: {
          create: {
            name: 'Default',
            sku: `ENG-A-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varAId = prodA.variants[0].id;

    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Engine Product B',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `ENG-B-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;
  }, 30000);

  afterAll(async () => {
    // Stock movements are immutable by PostgreSQL trigger, so we only close connections.
    await moduleRef?.close();
  }, 30000);

  it('applies opening stock atomically with decimal precision and logs movement', async () => {
    const res = await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'OPENING',
      idempotencyKey: `opening-${suffix}`,
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varAId,
          type: StockMovementType.OPENING,
          quantity: '10.000',
          note: 'Initial stock',
        },
      ],
    });

    expect(res.replayed).toBe(false);
    expect(res.balances[0].onHand).toBe('10.000');
    expect(res.movements[0].balanceBefore).toBe('0.000');
    expect(res.movements[0].quantityDelta).toBe('10.000');
    expect(res.movements[0].balanceAfter).toBe('10.000');
    createdMovementId = res.movements[0].id;
  });

  it('handles idempotency replay and rejects payload mismatch with 409', async () => {
    const replay = await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'OPENING',
      idempotencyKey: `opening-${suffix}`,
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varAId,
          type: StockMovementType.OPENING,
          quantity: '10',
          note: 'Initial stock',
        },
      ],
    });

    expect(replay.replayed).toBe(true);
    expect(replay.movements[0].id).toBe(createdMovementId);

    await expect(
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'OPENING',
        idempotencyKey: `opening-${suffix}`,
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.OPENING,
            quantity: '25.000',
            note: 'Tampered payload',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    // Same key in Org B is completely independent
    const orgBOpening = await stockEngine.applyMovements({
      organizationId: orgBId,
      createdById: userBId,
      operationType: 'OPENING',
      idempotencyKey: `opening-${suffix}`,
      movements: [
        {
          warehouseId: whB1Id,
          variantId: varBId,
          type: StockMovementType.OPENING,
          quantity: '5',
        },
      ],
    });
    expect(orgBOpening.replayed).toBe(false);
    expect(orgBOpening.balances[0].onHand).toBe('5.000');
  });

  it('creates exactly one mutation for concurrent duplicate requests with the same idempotency key', async () => {
    const key = `concurrent-in-${suffix}`;
    const results = await Promise.all([
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_IN',
        idempotencyKey: key,
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.IN,
            quantity: '2.500',
          },
        ],
      }),
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_IN',
        idempotencyKey: key,
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.IN,
            quantity: '2.500',
          },
        ],
      }),
    ]);

    const replayedCount = results.filter((r) => r.replayed).length;
    const freshCount = results.filter((r) => !r.replayed).length;
    expect(freshCount).toBe(1);
    expect(replayedCount).toBe(1);

    const balance = await prisma.stockBalance.findUnique({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whA1Id,
          variantId: varAId,
        },
      },
    });
    expect(balance!.onHand.toFixed(3)).toBe('12.500');
  });

  it('prevents overselling under concurrent stock-out requests (SELECT FOR UPDATE)', async () => {
    // Available balance is 12.500. Two concurrent deductions of 7.000 must allow ONLY ONE.
    const outcomes = await Promise.allSettled([
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_OUT',
        idempotencyKey: `race-out-1-${suffix}`,
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.OUT,
            quantity: '7.000',
          },
        ],
      }),
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_OUT',
        idempotencyKey: `race-out-2-${suffix}`,
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.OUT,
            quantity: '7.000',
          },
        ],
      }),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );

    const balance = await prisma.stockBalance.findUnique({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whA1Id,
          variantId: varAId,
        },
      },
    });
    expect(balance!.onHand.toFixed(3)).toBe('5.500');
  });

  it('rolls back failed transaction and does NOT persist its idempotency key', async () => {
    const failedKey = `failed-tx-${suffix}`;

    await expect(
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'MULTI_MOVE',
        idempotencyKey: failedKey,
        movements: [
          {
            warehouseId: whA2Id,
            variantId: varAId,
            type: StockMovementType.IN,
            quantity: '5.000',
          },
          {
            warehouseId: whA1Id,
            variantId: varAId,
            type: StockMovementType.OUT,
            quantity: '999.000', // fails due to insufficient stock
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    // Branch WH must remain empty / zero
    const branchBalance = await prisma.stockBalance.findUnique({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whA2Id,
          variantId: varAId,
        },
      },
    });
    expect(branchBalance).toBeNull();

    // Failed idempotency key must NOT be saved
    const storedKey = await prisma.inventoryIdempotencyKey.findUnique({
      where: {
        organizationId_key: {
          organizationId: orgAId,
          key: failedKey,
        },
      },
    });
    expect(storedKey).toBeNull();
  });

  it('enforces tenant isolation across warehouses and variants', async () => {
    await expect(
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: whB1Id, // Org B warehouse
            variantId: varAId,
            type: StockMovementType.IN,
            quantity: '1',
          },
        ],
      }),
    ).rejects.toThrow(NotFoundException);

    await expect(
      stockEngine.applyMovements({
        organizationId: orgAId,
        createdById: userAId,
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: whA1Id,
            variantId: varBId, // Org B variant
            type: StockMovementType.IN,
            quantity: '1',
          },
        ],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('blocks UPDATE and DELETE on stock_movements via PostgreSQL immutability trigger', async () => {
    await expect(
      prisma.$executeRaw`
        UPDATE "stock_movements"
        SET "note" = 'tampered'
        WHERE "id" = ${createdMovementId}
      `,
    ).rejects.toThrow(/immutable/i);

    await expect(
      prisma.$executeRaw`
        DELETE FROM "stock_movements"
        WHERE "id" = ${createdMovementId}
      `,
    ).rejects.toThrow(/immutable/i);
  });

  it('keeps StockBalance equal to SUM(StockMovement.quantityDelta) across all movements', async () => {
    const [balance, agg] = await Promise.all([
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whA1Id,
            variantId: varAId,
          },
        },
      }),
      prisma.stockMovement.aggregate({
        where: {
          organizationId: orgAId,
          warehouseId: whA1Id,
          variantId: varAId,
        },
        _sum: { quantityDelta: true },
      }),
    ]);

    expect(balance!.onHand.toFixed(3)).toBe(
      agg._sum.quantityDelta!.toFixed(3),
    );
  });
});
