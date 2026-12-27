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
  WarehouseStatus,
} from '@prisma/client';
import request from 'supertest';
import type { Server } from 'http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

const TEST_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'nuvora-stock-ops-e2e-secret-123';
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

describe('Inventory Phase 3.3B: Stock Operations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let server: Server;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let userAId = '';
  let userBId = '';
  let tokenA = '';
  let tokenB = '';

  let whActiveAId = '';
  let whInactiveAId = '';
  let whBId = '';
  let varActiveAId = '';
  let varArchivedAId = '';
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
    server = app.getHttpServer() as Server;

    const [orgA, orgB] = await Promise.all([
      prisma.organization.create({
        data: { name: 'Ops Org A', slug: `ops-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Ops Org B', slug: `ops-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Ops Owner A',
          email: `ops-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Ops Owner B',
          email: `ops-owner-b-${suffix}@nuvora.test`,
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

    [tokenA, tokenB] = await Promise.all([
      jwtService.signAsync(
        { sub: userAId, email: userA.email },
        { secret: TEST_ACCESS_SECRET },
      ),
      jwtService.signAsync(
        { sub: userBId, email: userB.email },
        { secret: TEST_ACCESS_SECRET },
      ),
    ]);

    const [whActiveA, whInactiveA, whB] = await Promise.all([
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
          name: 'Inactive WH',
          code: 'INACT',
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
    whActiveAId = whActiveA.id;
    whInactiveAId = whInactiveA.id;
    whBId = whB.id;

    const prodA = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Ops Product A',
        baseUnit: 'kg',
        status: ProductStatus.ACTIVE,
        variants: {
          create: [
            {
              name: 'Default',
              sku: `OPS-A-${suffix}`,
              minStock: '5.000',
              isDefault: true,
              status: ProductVariantStatus.ACTIVE,
            },
            {
              name: 'Archived',
              sku: `OPS-A-ARCH-${suffix}`,
              isDefault: false,
              status: ProductVariantStatus.ARCHIVED,
            },
          ],
        },
      },
      include: { variants: true },
    });
    varActiveAId = prodA.variants.find((v) => v.isDefault)!.id;
    varArchivedAId = prodA.variants.find((v) => !v.isDefault)!.id;

    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Ops Product B',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `OPS-B-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;
  }, 30000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('rejects mutations without Idempotency-Key and validates decimal quantities', async () => {
    const missingKey = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '5',
      });
    expect(missingKey.status).toBe(400);

    const zeroQty = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `zero-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '0',
      });
    expect(zeroQty.status).toBe(400);

    const negQty = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `neg-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '-5',
      });
    expect(negQty.status).toBe(422);

    const fourDecimals = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `dp4-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '1.2345',
      });
    expect(fourDecimals.status).toBe(422);
  });

  it('enforces single opening stock per warehouse & variant even under concurrent requests', async () => {
    const [r1, r2] = await Promise.all([
      request(server)
        .post('/api/v1/inventory/stock/opening')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `open-race-1-${suffix}`)
        .send({
          warehouseId: whActiveAId,
          variantId: varActiveAId,
          quantity: '10.000',
          note: 'Opening race 1',
        }),
      request(server)
        .post('/api/v1/inventory/stock/opening')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `open-race-2-${suffix}`)
        .send({
          warehouseId: whActiveAId,
          variantId: varActiveAId,
          quantity: '10.000',
          note: 'Opening race 2',
        }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winner = r1.status === 201 ? r1 : r2;
    const winnerKey =
      r1.status === 201 ? `open-race-1-${suffix}` : `open-race-2-${suffix}`;
    const winnerNote =
      r1.status === 201 ? 'Opening race 1' : 'Opening race 2';

    // Replaying the winner key returns the original result (replayed: true)
    const replay = await request(server)
      .post('/api/v1/inventory/stock/opening')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', winnerKey)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '10.000',
        note: winnerNote,
      });
    expect(replay.status).toBe(201);
    expect(replay.body.meta.replayed).toBe(true);
    expect(replay.body.data.movement.id).toBe(winner.body.data.movement.id);

    // Different key with same warehouse/variant -> 409 Conflict
    const secondOpening = await request(server)
      .post('/api/v1/inventory/stock/opening')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `open-second-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '5.000',
      });
    expect(secondOpening.status).toBe(409);
  });

  it('rejects inactive warehouse, archived variant, and foreign tenant resources', async () => {
    const inactiveWh = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `inact-wh-${suffix}`)
      .send({
        warehouseId: whInactiveAId,
        variantId: varActiveAId,
        quantity: '5',
      });
    expect(inactiveWh.status).toBe(409);

    const archivedVar = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `arch-var-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varArchivedAId,
        quantity: '5',
      });
    expect(archivedVar.status).toBe(409);

    const foreignVar = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `for-var-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varBId,
        quantity: '5',
      });
    expect(foreignVar.status).toBe(404);

    const foreignWh = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `for-wh-${suffix}`)
      .send({
        warehouseId: whBId,
        variantId: varActiveAId,
        quantity: '5',
      });
    expect(foreignWh.status).toBe(404);
  });

  it('records stock in, stock out, adjustments, and idempotency mismatch conflict', async () => {
    // 10.000 + 10.500 = 20.500
    const stockIn = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `in-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '10.500',
        referenceType: 'MANUAL',
        referenceId: 'IN-001',
        note: 'Restock barang',
      });
    expect(stockIn.status).toBe(201);
    expect(stockIn.body.data.balance.onHand).toBe('20.500');
    expect(stockIn.body.data.movement.type).toBe('IN');

    // Same key, different payload -> 409
    const mismatch = await request(server)
      .post('/api/v1/inventory/stock/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `in-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '99.000',
        referenceType: 'MANUAL',
        referenceId: 'IN-001',
        note: 'Restock barang',
      });
    expect(mismatch.status).toBe(409);

    // 20.500 + 2.000 = 22.500 (ADJUSTMENT_IN)
    const adjIn = await request(server)
      .post('/api/v1/inventory/stock/adjustments/in')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `adj-in-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '2.000',
        note: 'Penyesuaian hasil pemeriksaan stok',
      });
    expect(adjIn.status).toBe(201);
    expect(adjIn.body.data.movement.type).toBe('ADJUSTMENT_IN');
    expect(adjIn.body.data.balance.onHand).toBe('22.500');

    // Adjustment without reason -> 422
    const adjNoNote = await request(server)
      .post('/api/v1/inventory/stock/adjustments/out')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `adj-nonote-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '1.000',
      });
    expect(adjNoNote.status).toBe(422);

    // 22.500 - 2.500 = 20.000 (ADJUSTMENT_OUT)
    const adjOut = await request(server)
      .post('/api/v1/inventory/stock/adjustments/out')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `adj-out-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '2.500',
        note: 'Damaged items removed',
      });
    expect(adjOut.status).toBe(201);
    expect(adjOut.body.data.movement.type).toBe('ADJUSTMENT_OUT');
    expect(adjOut.body.data.balance.onHand).toBe('20.000');

    // Stock out > balance -> 409
    const tooMuch = await request(server)
      .post('/api/v1/inventory/stock/out')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `out-too-much-${suffix}`)
      .send({
        warehouseId: whActiveAId,
        variantId: varActiveAId,
        quantity: '25.000',
      });
    expect(tooMuch.status).toBe(409);
  });

  it('prevents overselling under concurrent HTTP stock-out requests', async () => {
    // Balance is 20.000. Two concurrent deductions of 15.000 -> only one succeeds, leaving 5.000 (LOW_STOCK).
    const [r1, r2] = await Promise.all([
      request(server)
        .post('/api/v1/inventory/stock/out')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `http-race-1-${suffix}`)
        .send({
          warehouseId: whActiveAId,
          variantId: varActiveAId,
          quantity: '15.000',
        }),
      request(server)
        .post('/api/v1/inventory/stock/out')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `http-race-2-${suffix}`)
        .send({
          warehouseId: whActiveAId,
          variantId: varActiveAId,
          quantity: '15.000',
        }),
    ]);

    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409]);

    const variantRes = await request(server)
      .get(`/api/v1/inventory/stock/balances/${varActiveAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(variantRes.status).toBe(200);
    expect(variantRes.body.data.totalOnHand).toBe('5.000');
    expect(variantRes.body.data.activeWarehouseOnHand).toBe('5.000');
    expect(variantRes.body.data.stockStatus).toBe('LOW_STOCK');

    // List balances scoped to org A
    const listRes = await request(server)
      .get('/api/v1/inventory/stock/balances')
      .query({ warehouseId: whActiveAId, page: 1, limit: 10 })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].onHand).toBe('5.000');

    // Org B cannot inspect Org A variant balance
    const foreignBalance = await request(server)
      .get(`/api/v1/inventory/stock/balances/${varActiveAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(foreignBalance.status).toBe(404);
  });
});
