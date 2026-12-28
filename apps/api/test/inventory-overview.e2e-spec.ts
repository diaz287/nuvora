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
  ProductStatus,
  ProductVariantStatus,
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
  process.env.JWT_ACCESS_SECRET || 'nuvora-overview-e2e-secret-123';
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

describe('Inventory Phase 3.5: Overview — Real PostgreSQL (e2e)', () => {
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

  let whMainId = '';
  let whBranchId = '';
  let whInactiveId = '';
  let whBId = '';

  let varInStockId = ''; // Main 10.250 + Branch 5.500 = 15.750 (minStock 10.000) -> IN_STOCK
  let varLowStockId = ''; // Main 3.000 + Branch 2.000 = 5.000 (minStock 5.000) -> LOW_STOCK
  let varOutNoBalId = ''; // no balance row at all (minStock 2.000) -> OUT_OF_STOCK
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
        data: { name: 'Ovw Org A', slug: `ovw-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Ovw Org B', slug: `ovw-org-b-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Ovw Org Empty', slug: `ovw-org-empty-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;
    orgEmptyId = orgEmpty.id;

    const [userA, userB, userEmpty] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Ovw Owner A',
          email: `ovw-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Ovw Owner B',
          email: `ovw-owner-b-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgBId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Ovw Owner Empty',
          email: `ovw-owner-empty-${suffix}@nuvora.test`,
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

    const [whMain, whBranch, whInactive, whB] = await Promise.all([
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
          organizationId: orgAId,
          name: 'Closed WH',
          code: 'OFF',
          status: WarehouseStatus.INACTIVE,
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
    whMainId = whMain.id;
    whBranchId = whBranch.id;
    whInactiveId = whInactive.id;
    whBId = whB.id;

    // Active product 1 with 2 active variants + 1 archived variant
    const prod1 = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Kopi Arabika',
        baseUnit: 'kg',
        status: ProductStatus.ACTIVE,
        variants: {
          create: [
            {
              name: '250g',
              sku: `OVW-KOPI-250-${suffix}`,
              minStock: '10.000',
              isDefault: true,
              status: ProductVariantStatus.ACTIVE,
            },
            {
              name: '500g',
              sku: `OVW-KOPI-500-${suffix}`,
              minStock: '5.000',
              isDefault: false,
              status: ProductVariantStatus.ACTIVE,
            },
            {
              name: 'Archived Pack',
              sku: `OVW-KOPI-ARCH-${suffix}`,
              minStock: '99.000',
              isDefault: false,
              status: ProductVariantStatus.ARCHIVED,
            },
          ],
        },
      },
      include: { variants: true },
    });
    varInStockId = prod1.variants.find((v) => v.name === '250g')!.id;
    varLowStockId = prod1.variants.find((v) => v.name === '500g')!.id;

    // Active product 2 with 1 variant that has NO StockBalance row
    const prod2 = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Teh Hijau',
        baseUnit: 'pcs',
        status: ProductStatus.ACTIVE,
        variants: {
          create: {
            name: 'Default',
            sku: `OVW-TEH-${suffix}`,
            minStock: '2.000',
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varOutNoBalId = prod2.variants[0].id;

    // Archived product (must be excluded from all KPIs & alerts)
    await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Archived Product',
        baseUnit: 'pcs',
        status: ProductStatus.ARCHIVED,
        deletedAt: new Date(),
        variants: {
          create: {
            name: 'Default',
            sku: `OVW-ARCH-PROD-${suffix}`,
            minStock: '10.000',
            isDefault: true,
            status: ProductVariantStatus.ACTIVE,
          },
        },
      },
    });

    // Org B product & stock (must not leak)
    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Org B Item',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `OVW-B-${suffix}`,
            minStock: '5.000',
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;

    // Seed Org A balances via StockEngineService
    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'OPENING',
      movements: [
        {
          warehouseId: whMainId,
          variantId: varInStockId,
          type: StockMovementType.OPENING,
          quantity: '10.250',
        },
        {
          warehouseId: whBranchId,
          variantId: varInStockId,
          type: StockMovementType.OPENING,
          quantity: '5.500',
        },
        {
          warehouseId: whMainId,
          variantId: varLowStockId,
          type: StockMovementType.OPENING,
          quantity: '3.000',
        },
        {
          warehouseId: whBranchId,
          variantId: varLowStockId,
          type: StockMovementType.OPENING,
          quantity: '2.000',
        },
      ],
    });

    // Seed a balance in INACTIVE warehouse directly (must NOT be summed into totalStock)
    await prisma.stockBalance.create({
      data: {
        organizationId: orgAId,
        warehouseId: whInactiveId,
        variantId: varLowStockId,
        onHand: '50.000',
      },
    });

    // Seed Org B stock
    await stockEngine.applyMovements({
      organizationId: orgBId,
      createdById: userBId,
      operationType: 'OPENING',
      movements: [
        {
          warehouseId: whBId,
          variantId: varBId,
          type: StockMovementType.OPENING,
          quantity: '100.000',
        },
      ],
    });
  }, 30000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('returns zeroed KPIs for an empty organization', async () => {
    const res = await request(server)
      .get('/api/v1/inventory/overview')
      .set('Authorization', `Bearer ${tokenEmpty}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalProducts: 0,
      totalVariants: 0,
      totalStock: '0.000',
      totalWarehouses: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    });
  });

  it('computes accurate multi-warehouse KPIs excluding archived products/variants and inactive warehouses', async () => {
    // Active products: 2 (Kopi Arabika, Teh Hijau)
    // Active variants of active products: 3 (250g, 500g, Teh Hijau Default)
    // Active warehouses: 2 (Alpha Main, Beta Branch)
    // Total stock (active warehouses only): 10.250 + 5.500 + 3.000 + 2.000 = 20.750
    // LOW_STOCK: 500g (5.000 <= 5.000) -> 1
    // OUT_OF_STOCK: Teh Hijau Default (no balance row = 0) -> 1
    const res = await request(server)
      .get('/api/v1/inventory/overview')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalProducts: 2,
      totalVariants: 3,
      totalStock: '20.750',
      totalWarehouses: 2,
      lowStockCount: 1,
      outOfStockCount: 1,
    });

    // Rejects organizationId query injection
    const injected = await request(server)
      .get('/api/v1/inventory/overview')
      .query({ organizationId: orgBId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(injected.status).toBe(422);
  });

  it('lists stock alerts with status, warehouse, search filters, pagination, and tenant isolation', async () => {
    const allAlerts = await request(server)
      .get('/api/v1/inventory/overview/stock-alerts')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(allAlerts.status).toBe(200);
    expect(allAlerts.body.data.pagination.total).toBe(2);
    expect(allAlerts.body.data.items[0]).toMatchObject({
      variantId: varOutNoBalId,
      totalOnHand: '0.000',
      status: 'OUT_OF_STOCK',
    });
    expect(allAlerts.body.data.items[1]).toMatchObject({
      variantId: varLowStockId,
      totalOnHand: '5.000',
      status: 'LOW_STOCK',
    });

    const lowOnly = await request(server)
      .get('/api/v1/inventory/overview/stock-alerts')
      .query({ status: 'LOW_STOCK', search: '500g' })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(lowOnly.status).toBe(200);
    expect(lowOnly.body.data.items).toHaveLength(1);
    expect(lowOnly.body.data.items[0].variantId).toBe(varLowStockId);

    const byWh = await request(server)
      .get('/api/v1/inventory/overview/stock-alerts')
      .query({ warehouseId: whMainId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(byWh.status).toBe(200);
    expect(byWh.body.data.items).toHaveLength(1);
    expect(byWh.body.data.items[0]).toMatchObject({
      variantId: varLowStockId,
      totalOnHand: '5.000',
      warehouseOnHand: '3.000',
      status: 'LOW_STOCK',
    });

    const foreignWh = await request(server)
      .get('/api/v1/inventory/overview/stock-alerts')
      .query({ warehouseId: whBId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(foreignWh.status).toBe(404);
  });

  it('returns active warehouse summary without mixing org-level minStock thresholds', async () => {
    const res = await request(server)
      .get('/api/v1/inventory/overview/warehouse-summary')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.thresholdNote).toBeDefined();
    expect(res.body.data.items).toEqual([
      {
        warehouseId: whMainId,
        warehouseName: 'Alpha Main',
        warehouseCode: 'MAIN',
        status: 'ACTIVE',
        variantCountWithStock: 2,
        trackedVariantCount: 2,
        zeroBalanceVariantCount: 0,
        totalOnHand: '13.250',
      },
      {
        warehouseId: whBranchId,
        warehouseName: 'Beta Branch',
        warehouseCode: 'BR',
        status: 'ACTIVE',
        variantCountWithStock: 2,
        trackedVariantCount: 2,
        zeroBalanceVariantCount: 0,
        totalOnHand: '7.500',
      },
    ]);
  });

  it('reflects stock-in, stock-out, and transfer updates in KPIs and recent movements', async () => {
    // Stock-out 2.000 from 500g in Main -> 500g total drops 5.000 -> 3.000 (still LOW_STOCK)
    // Transfer 1.000 of 250g Main -> Branch -> totalStock unchanged!
    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'STOCK_OUT',
      movements: [
        {
          warehouseId: whMainId,
          variantId: varLowStockId,
          type: StockMovementType.OUT,
          quantity: '2.000',
        },
      ],
    });

    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'STOCK_TRANSFER',
      movements: [
        {
          warehouseId: whMainId,
          variantId: varInStockId,
          type: StockMovementType.TRANSFER_OUT,
          quantity: '1.000',
        },
        {
          warehouseId: whBranchId,
          variantId: varInStockId,
          type: StockMovementType.TRANSFER_IN,
          quantity: '1.000',
        },
      ],
    });

    const ovw = await request(server)
      .get('/api/v1/inventory/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ovw.status).toBe(200);
    expect(ovw.body.data.totalStock).toBe('18.750'); // 20.750 - 2.000 (transfer net 0)
    expect(ovw.body.data.lowStockCount).toBe(1);
    expect(ovw.body.data.outOfStockCount).toBe(1);

    const recent = await request(server)
      .get('/api/v1/inventory/overview/recent-movements')
      .query({ page: 1, limit: 3 })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(recent.status).toBe(200);
    expect(recent.body.data.items).toHaveLength(3);
    expect(recent.body.data.pagination.total).toBe(7); // 4 opening + 1 out + 2 transfer
    expect(
      recent.body.data.items.some(
        (m: { type: string }) => m.type === 'TRANSFER_IN',
      ),
    ).toBe(true);
    expect(recent.body.data.items[0].product).toBeDefined();
    expect(recent.body.data.items[0].variant).toBeDefined();
    expect(recent.body.data.items[0].warehouse).toBeDefined();

    // Org B sees only its own movement
    const orgBRecent = await request(server)
      .get('/api/v1/inventory/overview/recent-movements')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(orgBRecent.status).toBe(200);
    expect(orgBRecent.body.data.pagination.total).toBe(1);
  });
});
