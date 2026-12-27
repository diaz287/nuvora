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
  process.env.JWT_ACCESS_SECRET || 'nuvora-transfers-e2e-secret-123';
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

describe('Inventory Phase 3.4: Stock Transfers — Real PostgreSQL (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let stockEngine: StockEngineService;
  let server: Server;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let userAId = '';
  let userBId = '';
  let tokenA = '';
  let tokenB = '';

  let whMainId = '';
  let whBranchId = '';
  let whInactiveId = '';
  let whBId = '';

  let var1Id = ''; // starts at 20.000 in Main
  let var2Id = ''; // starts at 5.000 in Main
  let varArchivedId = '';
  let varBId = '';

  let draftTransferId = '';
  let draftItem1Id = '';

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

    const [orgA, orgB] = await Promise.all([
      prisma.organization.create({
        data: { name: 'Trf Org A', slug: `trf-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Trf Org B', slug: `trf-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Trf Owner A',
          email: `trf-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Trf Owner B',
          email: `trf-owner-b-${suffix}@nuvora.test`,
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

    const [whMain, whBranch, whInactive, whB] = await Promise.all([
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
    whMainId = whMain.id;
    whBranchId = whBranch.id;
    whInactiveId = whInactive.id;
    whBId = whB.id;

    const prodA = await prisma.product.create({
      data: {
        organizationId: orgAId,
        name: 'Transfer Product A',
        baseUnit: 'kg',
        status: ProductStatus.ACTIVE,
        variants: {
          create: [
            { name: 'Var 1', sku: `TRF-V1-${suffix}`, isDefault: true },
            { name: 'Var 2', sku: `TRF-V2-${suffix}`, isDefault: false },
            {
              name: 'Archived Var',
              sku: `TRF-ARCH-${suffix}`,
              isDefault: false,
              status: ProductVariantStatus.ARCHIVED,
            },
          ],
        },
      },
      include: { variants: true },
    });
    var1Id = prodA.variants.find((v) => v.name === 'Var 1')!.id;
    var2Id = prodA.variants.find((v) => v.name === 'Var 2')!.id;
    varArchivedId = prodA.variants.find((v) => v.name === 'Archived Var')!.id;

    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Org B Product',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `TRF-B-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;

    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'OPENING',
      movements: [
        {
          warehouseId: whMainId,
          variantId: var1Id,
          type: StockMovementType.OPENING,
          quantity: '20.000',
        },
        {
          warehouseId: whMainId,
          variantId: var2Id,
          type: StockMovementType.OPENING,
          quantity: '5.000',
        },
      ],
    });
  }, 30000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('creates/updates draft without touching stock balances or movements', async () => {
    // Same warehouse -> 400
    const sameWh = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whMainId,
      });
    expect(sameWh.status).toBe(400);

    // Inactive warehouse -> 409
    const inactive = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whInactiveId,
      });
    expect(inactive.status).toBe(409);

    // Foreign warehouse -> 404
    const foreignWh = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whBId,
      });
    expect(foreignWh.status).toBe(404);

    // Valid draft
    const createRes = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whBranchId,
        note: 'Initial draft',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.transfer.status).toBe('DRAFT');
    draftTransferId = createRes.body.data.transfer.id as string;

    const updateRes = await request(server)
      .patch(`/api/v1/inventory/transfers/${draftTransferId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Updated draft note' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.transfer.note).toBe('Updated draft note');

    // Stock remains untouched (2 movements only from opening)
    const movCount = await prisma.stockMovement.count({
      where: { organizationId: orgAId },
    });
    expect(movCount).toBe(2);
  });

  it('rejects completing an empty transfer', async () => {
    const res = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `empty-${suffix}`);
    expect(res.status).toBe(400);
  });

  it('adds, updates, deletes items, enforces uniqueness, archived variant, and cross-tenant rules', async () => {
    // Archived variant -> 409
    const archRes = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: varArchivedId, quantity: '1.000' });
    expect(archRes.status).toBe(409);

    // Foreign variant -> 404
    const foreignVar = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: varBId, quantity: '1.000' });
    expect(foreignVar.status).toBe(404);

    // Add item 1 (var1: 3.250)
    const item1 = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var1Id, quantity: '3.250' });
    expect(item1.status).toBe(201);
    draftItem1Id = item1.body.data.item.id as string;

    // Duplicate variant in same transfer -> 409
    const dup = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var1Id, quantity: '1.000' });
    expect(dup.status).toBe(409);

    // Update item 1 quantity to 4.500
    const upd = await request(server)
      .patch(
        `/api/v1/inventory/transfers/${draftTransferId}/items/${draftItem1Id}`,
      )
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ quantity: '4.500' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.item.quantity).toBe('4.500');

    // Add item 2 (var2: 1.750) then delete it, then re-add 1.250
    const item2 = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var2Id, quantity: '1.750' });
    expect(item2.status).toBe(201);
    const item2Id = item2.body.data.item.id as string;

    const del = await request(server)
      .delete(`/api/v1/inventory/transfers/${draftTransferId}/items/${item2Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(del.status).toBe(200);

    const item2Re = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var2Id, quantity: '1.250' });
    expect(item2Re.status).toBe(201);

    // Org B cannot view or mutate Org A transfer
    const foreignGet = await request(server)
      .get(`/api/v1/inventory/transfers/${draftTransferId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(foreignGet.status).toBe(404);
  });

  it('completes multi-item transfer atomically with 2 movements per item, idempotency replay & mismatch', async () => {
    const completeKey = `complete-main-${suffix}`;

    // Two concurrent complete requests with the SAME idempotency key -> exactly ONE mutates
    const [c1, c2] = await Promise.all([
      request(server)
        .post(`/api/v1/inventory/transfers/${draftTransferId}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', completeKey),
      request(server)
        .post(`/api/v1/inventory/transfers/${draftTransferId}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', completeKey),
    ]);

    expect(c1.status).toBe(200);
    expect(c2.status).toBe(200);
    const replayedFlags = [c1.body.meta.replayed, c2.body.meta.replayed].sort();
    expect(replayedFlags).toEqual([false, true]);
    expect(c1.body.data.movements).toHaveLength(4); // 2 items * 2 movements
    expect(c1.body.data.transfer.status).toBe('COMPLETED');

    // Different key for already-completed transfer -> 409
    const duplicateKeyDiff = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `complete-again-${suffix}`);
    expect(duplicateKeyDiff.status).toBe(409);

    // Cannot edit or cancel completed transfer
    const editCompleted = await request(server)
      .patch(`/api/v1/inventory/transfers/${draftTransferId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Should fail' });
    expect(editCompleted.status).toBe(409);

    const cancelCompleted = await request(server)
      .post(`/api/v1/inventory/transfers/${draftTransferId}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cancelCompleted.status).toBe(409);

    // Check balances:
    // var1: Main 20.000 - 4.500 = 15.500, Branch 4.500
    // var2: Main 5.000 - 1.250 = 3.750, Branch 1.250
    const [b1Main, b1Br, b2Main, b2Br] = await Promise.all([
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whMainId,
            variantId: var1Id,
          },
        },
      }),
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whBranchId,
            variantId: var1Id,
          },
        },
      }),
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whMainId,
            variantId: var2Id,
          },
        },
      }),
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whBranchId,
            variantId: var2Id,
          },
        },
      }),
    ]);

    expect(b1Main!.onHand.toFixed(3)).toBe('15.500');
    expect(b1Br!.onHand.toFixed(3)).toBe('4.500');
    expect(b2Main!.onHand.toFixed(3)).toBe('3.750');
    expect(b2Br!.onHand.toFixed(3)).toBe('1.250');

    // Re-using completeKey on another transfer -> 409 mismatch
    const otherDraft = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whBranchId,
      });
    const otherId = otherDraft.body.data.transfer.id as string;

    const mismatchKey = await request(server)
      .post(`/api/v1/inventory/transfers/${otherId}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', completeKey);
    expect(mismatchKey.status).toBe(409);

    // Cancel that unused draft
    const cancelRes = await request(server)
      .post(`/api/v1/inventory/transfers/${otherId}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.transfer.status).toBe('CANCELLED');
  });

  it('rolls back atomically when item #2 has insufficient stock', async () => {
    const trfRes = await request(server)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sourceWarehouseId: whMainId,
        destinationWarehouseId: whBranchId,
        note: 'Should rollback',
      });
    const trfId = trfRes.body.data.transfer.id as string;

    await request(server)
      .post(`/api/v1/inventory/transfers/${trfId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var1Id, quantity: '2.000' })
      .expect(201);

    await request(server)
      .post(`/api/v1/inventory/transfers/${trfId}/items`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ variantId: var2Id, quantity: '99.000' }) // exceeds 3.750
      .expect(201);

    const failRes = await request(server)
      .post(`/api/v1/inventory/transfers/${trfId}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', `rollback-${suffix}`);
    expect(failRes.status).toBe(409);

    // Transfer must remain DRAFT and var1 Main balance must still be 15.500
    const reloaded = await request(server)
      .get(`/api/v1/inventory/transfers/${trfId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(reloaded.body.data.transfer.status).toBe('DRAFT');

    const b1Main = await prisma.stockBalance.findUnique({
      where: {
        organizationId_warehouseId_variantId: {
          organizationId: orgAId,
          warehouseId: whMainId,
          variantId: var1Id,
        },
      },
    });
    expect(b1Main!.onHand.toFixed(3)).toBe('15.500');
  });

  it('prevents overselling under concurrent transfers competing for the same source balance', async () => {
    // var1 Main has 15.500. Two concurrent transfers of 10.000 each -> only ONE succeeds.
    const [t1, t2] = await Promise.all([
      request(server)
        .post('/api/v1/inventory/transfers')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          sourceWarehouseId: whMainId,
          destinationWarehouseId: whBranchId,
        }),
      request(server)
        .post('/api/v1/inventory/transfers')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          sourceWarehouseId: whMainId,
          destinationWarehouseId: whBranchId,
        }),
    ]);

    const t1Id = t1.body.data.transfer.id as string;
    const t2Id = t2.body.data.transfer.id as string;

    await Promise.all([
      request(server)
        .post(`/api/v1/inventory/transfers/${t1Id}/items`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ variantId: var1Id, quantity: '10.000' }),
      request(server)
        .post(`/api/v1/inventory/transfers/${t2Id}/items`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ variantId: var1Id, quantity: '10.000' }),
    ]);

    const [r1, r2] = await Promise.all([
      request(server)
        .post(`/api/v1/inventory/transfers/${t1Id}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `race-trf-1-${suffix}`),
      request(server)
        .post(`/api/v1/inventory/transfers/${t2Id}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `race-trf-2-${suffix}`),
    ]);

    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    const [b1Main, b1Br] = await Promise.all([
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whMainId,
            variantId: var1Id,
          },
        },
      }),
      prisma.stockBalance.findUnique({
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: orgAId,
            warehouseId: whBranchId,
            variantId: var1Id,
          },
        },
      }),
    ]);
    expect(b1Main!.onHand.toFixed(3)).toBe('5.500');
    expect(b1Br!.onHand.toFixed(3)).toBe('14.500');
  });

  it('completes opposite-direction concurrent transfers without deadlock and keeps reconciliation 100% MATCH', async () => {
    // Main has var1=5.500, Branch has var1=14.500. Transfer 1: Main -> Branch (1.000). Transfer 2: Branch -> Main (2.000).
    const [tFwd, tRev] = await Promise.all([
      request(server)
        .post('/api/v1/inventory/transfers')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          sourceWarehouseId: whMainId,
          destinationWarehouseId: whBranchId,
        }),
      request(server)
        .post('/api/v1/inventory/transfers')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          sourceWarehouseId: whBranchId,
          destinationWarehouseId: whMainId,
        }),
    ]);

    const fwdId = tFwd.body.data.transfer.id as string;
    const revId = tRev.body.data.transfer.id as string;

    await Promise.all([
      request(server)
        .post(`/api/v1/inventory/transfers/${fwdId}/items`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ variantId: var1Id, quantity: '1.000' }),
      request(server)
        .post(`/api/v1/inventory/transfers/${revId}/items`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ variantId: var1Id, quantity: '2.000' }),
    ]);

    const [rFwd, rRev] = await Promise.all([
      request(server)
        .post(`/api/v1/inventory/transfers/${fwdId}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `deadlock-fwd-${suffix}`),
      request(server)
        .post(`/api/v1/inventory/transfers/${revId}/complete`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', `deadlock-rev-${suffix}`),
    ]);

    expect(rFwd.status).toBe(200);
    expect(rRev.status).toBe(200);

    // Reconciliation must show 0 mismatches across entire Org A
    const recRes = await request(server)
      .get('/api/v1/inventory/reconciliation')
      .query({ status: 'MISMATCH' })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.items).toHaveLength(0);

    // List API supports filtering by status
    const listCompleted = await request(server)
      .get('/api/v1/inventory/transfers')
      .query({ status: 'COMPLETED', sourceWarehouseId: whMainId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listCompleted.status).toBe(200);
    expect(listCompleted.body.data.items.length).toBeGreaterThanOrEqual(3);
  });
});
