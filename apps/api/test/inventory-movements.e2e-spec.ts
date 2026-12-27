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
  StockTransferStatus,
  WarehouseStatus,
} from '@prisma/client';
import request from 'supertest';
import type { Server } from 'http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { StockEngineService } from '../src/modules/inventory/stock/stock-engine.service';

const TEST_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'nuvora-movements-e2e-secret-123';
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

describe('Inventory Phase 3.3C: Movement History (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let stockEngine: StockEngineService;
  let server: Server;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let userAId = '';
  let staffAId = '';
  let userBId = '';
  let tokenA = '';
  let tokenB = '';

  let whA1Id = '';
  let whA2Id = '';
  let whB1Id = '';
  let prodAId = '';
  let varAId = '';
  let varBId = '';
  let transferMovId = '';
  let openingMovId = '';
  let orgBMovId = '';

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
        data: { name: 'Mov Org A', slug: `mov-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Mov Org B', slug: `mov-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, staffA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Mov Owner A',
          email: `mov-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Mov Staff A',
          email: `mov-staff-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Mov Owner B',
          email: `mov-owner-b-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgBId,
        },
      }),
    ]);
    userAId = userA.id;
    staffAId = staffA.id;
    userBId = userB.id;

    await prisma.membership.createMany({
      data: [
        { userId: userAId, organizationId: orgAId, role: OrganizationRole.OWNER },
        {
          userId: staffAId,
          organizationId: orgAId,
          role: OrganizationRole.STAFF,
        },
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

    const [whA1, whA2, whB1] = await Promise.all([
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Gudang Utama',
          code: 'MAIN',
          status: WarehouseStatus.ACTIVE,
        },
      }),
      prisma.warehouse.create({
        data: {
          organizationId: orgAId,
          name: 'Gudang Cabang',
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
        name: 'Mov Kopi Arabika',
        baseUnit: 'kg',
        variants: {
          create: {
            name: 'Default',
            sku: `MOV-KOPI-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    prodAId = prodA.id;
    varAId = prodA.variants[0].id;

    const prodB = await prisma.product.create({
      data: {
        organizationId: orgBId,
        name: 'Mov Org B Product',
        baseUnit: 'pcs',
        variants: {
          create: {
            name: 'Default',
            sku: `MOV-B-${suffix}`,
            isDefault: true,
          },
        },
      },
      include: { variants: true },
    });
    varBId = prodB.variants[0].id;

    // Seed movements through StockEngineService
    const opening = await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'OPENING',
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varAId,
          type: StockMovementType.OPENING,
          quantity: '20.000',
          referenceType: 'INIT',
          referenceId: 'INIT-001',
          note: 'Initial batch',
        },
      ],
    });
    openingMovId = opening.movements[0].id;

    await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: staffAId,
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varAId,
          type: StockMovementType.IN,
          quantity: '5.500',
          referenceType: 'PO',
          referenceId: `PO-${suffix}`,
          note: 'Restock kopi dari supplier',
        },
      ],
    });

    // Seed a transfer header + item + movements so transfer relation tracing is verified
    const transfer = await prisma.stockTransfer.create({
      data: {
        organizationId: orgAId,
        sourceWarehouseId: whA1Id,
        destinationWarehouseId: whA2Id,
        referenceNumber: `TRF-${suffix}`,
        status: StockTransferStatus.COMPLETED,
        createdById: userAId,
        completedAt: new Date(),
        items: {
          create: {
            variant: {
              connect: {
                id_organizationId: {
                  id: varAId,
                  organizationId: orgAId,
                },
              },
            },
            quantity: '3.000',
          },
        },
      },
      include: { items: true },
    });

    const transferRes = await stockEngine.applyMovements({
      organizationId: orgAId,
      createdById: userAId,
      operationType: 'TRANSFER',
      movements: [
        {
          warehouseId: whA1Id,
          variantId: varAId,
          type: StockMovementType.TRANSFER_OUT,
          quantity: '3.000',
          transferItemId: transfer.items[0].id,
          referenceType: 'TRANSFER',
          referenceId: transfer.referenceNumber,
          note: 'Transfer to branch',
        },
        {
          warehouseId: whA2Id,
          variantId: varAId,
          type: StockMovementType.TRANSFER_IN,
          quantity: '3.000',
          transferItemId: transfer.items[0].id,
          referenceType: 'TRANSFER',
          referenceId: transfer.referenceNumber,
          note: 'Transfer from main',
        },
      ],
    });
    transferMovId = transferRes.movements[0].id;

    // Org B movement
    const orgBRes = await stockEngine.applyMovements({
      organizationId: orgBId,
      createdById: userBId,
      operationType: 'OPENING',
      movements: [
        {
          warehouseId: whB1Id,
          variantId: varBId,
          type: StockMovementType.OPENING,
          quantity: '10.000',
        },
      ],
    });
    orgBMovId = orgBRes.movements[0].id;
  }, 30000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('lists movements with default createdAt DESC sorting and pagination', async () => {
    const res = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ page: 1, limit: 2 })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
    });
  });

  it('supports filtering by warehouse, variant, product, type, reference, creator, search, and sorting', async () => {
    const byType = await request(server)
      .get('/api/v1/inventory/movements')
      .query({
        warehouseId: whA1Id,
        variantId: varAId,
        productId: prodAId,
        type: 'IN',
        referenceType: 'po',
        referenceId: `PO-${suffix}`,
        createdById: staffAId,
        search: 'supplier',
      })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(byType.status).toBe(200);
    expect(byType.body.data.items).toHaveLength(1);
    expect(byType.body.data.items[0].quantityDelta).toBe('5.500');
    expect(byType.body.data.items[0].balanceBefore).toBe('20.000');
    expect(byType.body.data.items[0].balanceAfter).toBe('25.500');

    const sortedAsc = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ sort: 'quantityDelta', order: 'asc', limit: 10 })
      .set('Authorization', `Bearer ${tokenA}`);

    expect(sortedAsc.status).toBe(200);
    expect(sortedAsc.body.data.items[0].quantityDelta).toBe('-3.000');
  });

  it('supports date range filtering and rejects invalid date range or unknown filters', async () => {
    const now = new Date();
    const past = new Date(now.getTime() - 60_000).toISOString();
    const future = new Date(now.getTime() + 60_000).toISOString();

    const validRange = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ startDate: past, endDate: future })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(validRange.status).toBe(200);
    expect(validRange.body.data.pagination.total).toBe(4);

    const emptyRange = await request(server)
      .get('/api/v1/inventory/movements')
      .query({
        startDate: '2020-01-01T00:00:00.000Z',
        endDate: '2020-01-02T00:00:00.000Z',
      })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(emptyRange.status).toBe(200);
    expect(emptyRange.body.data.items).toHaveLength(0);

    const reversedRange = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ startDate: future, endDate: past })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(reversedRange.status).toBe(400);

    const invalidType = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ type: 'INVALID_TYPE' })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(invalidType.status).toBe(422);

    // organizationId query param must be rejected by forbidNonWhitelisted
    const injectedOrg = await request(server)
      .get('/api/v1/inventory/movements')
      .query({ organizationId: orgBId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(injectedOrg.status).toBe(422);
  });

  it('returns movement detail with transfer relation and enforces tenant isolation', async () => {
    const detail = await request(server)
      .get(`/api/v1/inventory/movements/${transferMovId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(detail.status).toBe(200);
    expect(detail.body.data.movement.type).toBe('TRANSFER_OUT');
    expect(detail.body.data.movement.transfer).toMatchObject({
      referenceNumber: `TRF-${suffix}`,
      status: 'COMPLETED',
      quantity: '3.000',
      sourceWarehouse: { id: whA1Id },
      destinationWarehouse: { id: whA2Id },
    });

    // Foreign org detail -> 404
    const foreignDetail = await request(server)
      .get(`/api/v1/inventory/movements/${orgBMovId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(foreignDetail.status).toBe(404);

    // Unknown UUID -> 404
    const notFound = await request(server)
      .get('/api/v1/inventory/movements/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(notFound.status).toBe(404);

    // Read-only: no PATCH/DELETE endpoint
    const patchAttempt = await request(server)
      .patch(`/api/v1/inventory/movements/${openingMovId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'tamper' });
    expect(patchAttempt.status).toBe(404);

    const deleteAttempt = await request(server)
      .delete(`/api/v1/inventory/movements/${openingMovId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteAttempt.status).toBe(404);
  });
});
