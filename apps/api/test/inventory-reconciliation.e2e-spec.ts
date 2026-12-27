import {
  INestApplication,
  UnprocessableEntityException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  OrganizationRole,
  StockMovementType,
  WarehouseStatus,
} from '@prisma/client';
import request from 'supertest';
import type { Server } from 'http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { StockEngineService } from '../src/modules/inventory/stock/stock-engine.service';

const TEST_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'nuvora-reconcile-e2e-secret-123';
process.env.JWT_ACCESS_SECRET = TEST_ACCESS_SECRET;
process.env.JWT_SECRET = TEST_ACCESS_SECRET;

function formatValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): Array<{ field: string; message: string }> {
  const result: Array<{ field: string; message: string }> = [];
  for (const error of errors) {
    const field = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    if (error.constraints) {
      for (const message of Object.values(error.constraints)) {
        result.push({ field, message });
      }
    }
    if (error.children && error.children.length > 0) {
      result.push(...formatValidationErrors(error.children, field));
    }
  }
  return result;
}

describe('Inventory Phase 3.3D: Stock Reconciliation — Real PostgreSQL (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let stockEngine: StockEngineService;
  let server: Server;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let orgEmptyId = '';
  let userAId = '';
  let userBId = '';
  let userEmptyId = '';
  let tokenA = '';
  let tokenB = '';
  let tokenEmpty = '';

  let whA1Id = ''; // Main
  let whA2Id = ''; // Branch
  let whB1Id = '';

  let prodA1Id = '';
  let varMatchId = ''; // whA1: MATCH (0.300 == 0.300), whA2: MISMATCH (positive diff: 10.000 vs 7.500)
  let varNegDiffId = ''; // whA1: MISMATCH (negative diff: 3.000 vs 5.000)
  let varBalOnlyId = ''; // whA1: MISMATCH (balance without movement: 4.250 vs 0.000)
  let varMovOnlyId = ''; // whA1: MISMATCH (movement without balance: 0.000 vs 6.000)
  let varUntouchedId = ''; // never has balance or movement -> must NOT appear
  let varBId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (validationErrors) => {
          const errors = formatValidationErrors(validationErrors);
          return new UnprocessableEntityException({
            success: false,
            code: 'VALIDATION_ERROR',
            message: errors[0]?.message ?? 'Validation failed',
            errors,
          });
        },
      }),
    );

    await app.init();
    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
    stockEngine = app.get(StockEngineService);
    server = app.getHttpServer() as Server;

    const [orgA, orgB, orgEmpty] = await Promise.all([
      prisma.organization.create({
        data: { name: 'Rec Org A', slug: `rec-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Rec Org B', slug: `rec-org-b-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Rec Org Empty', slug: `rec-org-empty-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;
    orgEmptyId = orgEmpty.id;

    const [userA, userB, userEmpty] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Rec Owner A',
          email: `rec-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Rec Owner B',
          email: `rec-owner-b-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgBId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Rec Owner Empty',
          email: `rec-owner-empty-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgEmptyId,
        },
      }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
    userEmptyId = userEmpty.id;

    await prisma.membership.createMany({
      data: [
        { userId: userAId, organizationId: orgAId, role: OrganizationRole.OWNER },
        { userId: userBId, organizationId: orgBId, role: OrganizationRole.OWNER },
        {
          userId: userEmptyId,
          organizationId: orgEmptyId,
          role: OrganizationRole.OWNER,
        },
      ],
    });

    [tokenA, tokenB, tokenEmpty] = await Promise.all([
      jwtService.signAsync(
        { sub: userAId, email: userA.email },
        { secret: TEST_ACCESS_SECRET },
      ),
      jwtService.signAsync(
        { sub: userBId, email: userB.email },
        { secret: TEST_ACCESS_SECRET },
      ),
      jwtService.signAsync(
        { sub: userEmptyId, email: userEmpty.email },
        { secret: TEST_ACCESS_SECRET },
      ),
    ]);

    const [whA1, whA2, whB1] = await Promise.all([
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Alpha Main',
          code: 'MAIN',
          status: WarehouseStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Beta Branch',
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

    const prodA1 = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Rec Product 1',
        baseUnit: 'kg',
        variants: {
          create: [
            { name: 'Match Multi', sku: `REC-MATCH-${suffix}`, isDefault: true },
            { name: 'Neg Diff', sku: `REC-NEG-${suffix}`, isDefault: false },
          ],
        },
      },
      include: { variants: true },
    });
    prodA1Id = prodA1.id;
    varMatchId = prodA1.variants.find((v) => v.isDefault)!.id;
    varNegDiffId = prodA1.variants.find((v) => !v.isDefault)!.id;

    const prodA2 = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Rec Product 2',
        baseUnit: 'pcs',
        variants: {
          create: [
            {
              name: 'Balance Only',
              sku: `REC-BAL-${suffix}`,
              isDefault: true,
            },
            {
              name: 'Movement Only',
              sku: `REC-MOV-${suffix}`,
              isDefault: false,
            },
            {
              name: 'Untouched',
              sku: `REC-ZERO-${suffix}`,
              isDefault: false,
            },
          ],
        },
      },
      include: { variants: true },
    });
    varBalOnlyId = prodA2.variants.find((v) => v.name === 'Balance Only')!.id;
    varMovOnlyId = prodA2.variants.find((v) => v.name === 'Movement Only')!.id;
    varUntouchedId = prodA2.variants.find((v) => v.name === 'Untouched')!.id;

    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Org B Prod',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `REC-B-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;

    // 1. MATCH with decimal precision (0.100 + 0.200 = 0.300) in whA1
    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varMatchId,
          type: StockMovementType.IN,
          quantity: '0.100',
        },
        {
          warehouseId: whA1Id,
          variantId: varMatchId,
          type: StockMovementType.IN,
          quantity: '0.200',
        },
      ],
    });

    // 2. Positive difference (onHand 10.000, ledger 7.500 -> diff +2.500) in whA2
    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: whA2Id,
          variantId: varMatchId,
          type: StockMovementType.IN,
          quantity: '7.500',
        },
      ],
    });
    await prisma.stockBalance.update({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whA2Id,
          variantId: varMatchId,
        },
      },
      data: { onHand: '10.000' },
    });

    // 3. Negative difference (onHand 3.000, ledger 5.000 -> diff -2.000) in whA1
    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varNegDiffId,
          type: StockMovementType.IN,
          quantity: '5.000',
        },
      ],
    });
    await prisma.stockBalance.update({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whA1Id,
          variantId: varNegDiffId,
        },
      },
      data: { onHand: '3.000' },
    });

    // 4. StockBalance WITHOUT any StockMovement (onHand 4.250, ledger 0.000 -> diff 4.250)
    await prisma.stockBalance.create({
      data: {
        organizationId: orgAId,
        warehouseId: whA1Id,
        variantId: varBalOnlyId,
        onHand: '4.250',
      },
    });

    // 5. StockMovement WITHOUT any StockBalance (onHand 0.000, ledger 6.000 -> diff -6.000)
    await prisma.stockMovement.create({
      data: {
        organizationId: orgAId,
        warehouseId: whA1Id,
        variantId: varMovOnlyId,
        type: StockMovementType.IN,
        quantityDelta: '6.000',
        balanceBefore: '0.000',
        balanceAfter: '6.000',
        createdById: userAId,
      },
    });

    // Org B valid row (must never appear in Org A reconciliation)
    await stockEngine.applyMovements({
      organizationId: orgBId,
      createdById: userBId,
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: whB1Id,
          variantId: varBId,
          type: StockMovementType.IN,
          quantity: '12.000',
        },
      ],
    });
  }, 30000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('detects MATCH, positive diff, negative diff, balance-only, movement-only, and omits untouched pairs', async () => {
    const res = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .query({ page: 1, limit: 20 })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 5,
      totalPages: 1,
    });

    const items = res.body.data.items as Array<{
      warehouseId: string;
      variantId: string;
      onHand: string;
      ledgerBalance: string;
      difference: string;
      status: string;
    }>;

    // Untouched variant must NOT appear
    expect(items.some((i) => i.variantId === varUntouchedId)).toBe(false);

    // Org B variant must NOT leak
    expect(items.some((i) => i.variantId === varBId)).toBe(false);

    const matchRow = items.find(
      (i) => i.warehouseId === whA1Id && i.variantId === varMatchId,
    );
    expect(matchRow).toMatchObject({
      onHand: '0.300',
      ledgerBalance: '0.300',
      difference: '0.000',
      status: 'MATCH',
    });

    const posDiffRow = items.find(
      (i) => i.warehouseId === whA2Id && i.variantId === varMatchId,
    );
    expect(posDiffRow).toMatchObject({
      onHand: '10.000',
      ledgerBalance: '7.500',
      difference: '2.500',
      status: 'MISMATCH',
    });

    const negDiffRow = items.find(
      (i) => i.warehouseId === whA1Id && i.variantId === varNegDiffId,
    );
    expect(negDiffRow).toMatchObject({
      onHand: '3.000',
      ledgerBalance: '5.000',
      difference: '-2.000',
      status: 'MISMATCH',
    });

    const balOnlyRow = items.find(
      (i) => i.warehouseId === whA1Id && i.variantId === varBalOnlyId,
    );
    expect(balOnlyRow).toMatchObject({
      onHand: '4.250',
      ledgerBalance: '0.000',
      difference: '4.250',
      status: 'MISMATCH',
    });

    const movOnlyRow = items.find(
      (i) => i.warehouseId === whA1Id && i.variantId === varMovOnlyId,
    );
    expect(movOnlyRow).toMatchObject({
      onHand: '0.000',
      ledgerBalance: '6.000',
      difference: '-6.000',
      status: 'MISMATCH',
    });
  });

  it('supports filtering by status, warehouse, product, and pagination after aggregation', async () => {
    const mismatches = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .query({ status: 'MISMATCH', page: 1, limit: 2 })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(mismatches.status).toBe(200);
    expect(mismatches.body.data.items).toHaveLength(2);
    expect(mismatches.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
    });
    expect(
      mismatches.body.data.items.every(
        (i: { status: string }) => i.status === 'MISMATCH',
      ),
    ).toBe(true);

    const matches = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .query({ status: 'MATCH', warehouseId: whA1Id, productId: prodA1Id })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(matches.status).toBe(200);
    expect(matches.body.data.items).toHaveLength(1);
    expect(matches.body.data.items[0].variantId).toBe(varMatchId);
  });

  it('reconciles a single variant across multiple warehouses and rejects foreign variants with 404', async () => {
    const res = await request(server)
      .get(`/api/v1/inventory/reconciliation/${varMatchId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pagination.total).toBe(2);

    const foreign = await request(server)
      .get(`/api/v1/inventory/reconciliation/${varBId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(foreign.status).toBe(404);

    // organizationId query param must be rejected by forbidNonWhitelisted
    const injectedOrg = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .query({ organizationId: orgBId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(injectedOrg.status).toBe(422);
  });

  it('returns empty result for an organization with no stock activity and never mutates data', async () => {
    const [balCountBefore, movCountBefore] = await Promise.all([
      prisma.stockBalance.count({ where: { organizationId: orgAId } }),
      prisma.stockMovement.count({ where: { organizationId: orgAId } }),
    ]);

    const emptyRes = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .set('Authorization', `Bearer ${tokenEmpty}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });

    const [balCountAfter, movCountAfter] = await Promise.all([
      prisma.stockBalance.count({ where: { organizationId: orgAId } }),
      prisma.stockMovement.count({ where: { organizationId: orgAId } }),
    ]);

    expect(balCountAfter).toBe(balCountBefore);
    expect(movCountAfter).toBe(movCountBefore);
  });
});
