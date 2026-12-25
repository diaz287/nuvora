import {
  INestApplication,
  UnprocessableEntityException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationRole } from '@prisma/client';
import request from 'supertest';
import type { Server } from 'http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

const TEST_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'nuvora-inv-e2e-access-secret-123';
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

describe('Inventory Phase 3.2A: Categories & Warehouses (e2e)', () => {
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

  let catA1Id = '';
  let catB1Id = '';
  let whA1Id = '';
  let whB1Id = '';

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
        data: { name: 'Inv Org A', slug: `inv-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Inv Org B', slug: `inv-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Inv Owner A',
          email: `inv-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Inv Owner B',
          email: `inv-owner-b-${suffix}@nuvora.test`,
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
  }, 30000);

  afterAll(async () => {
    try {
      const orgIds = [orgAId, orgBId].filter(Boolean);
      const userIds = [userAId, userBId].filter(Boolean);

      if (prisma && orgIds.length > 0) {
        await prisma.stockBalance.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
        await prisma.productVariant.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
        await prisma.product.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
        await prisma.warehouse.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
        await prisma.category.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
        await prisma.membership.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
      }
      if (prisma && userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
      if (prisma && orgIds.length > 0) {
        await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
      }
    } finally {
      if (app) await app.close();
      else if (prisma) await prisma.$disconnect();
    }
  }, 30000);

  describe('Categories', () => {
    it('creates categories, rejects duplicate names per org, allows same name across orgs', async () => {
      const resA = await request(server)
        .post('/api/v1/inventory/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Apparel', description: 'Clothing and wearables' });
      expect(resA.status).toBe(201);
      catA1Id = resA.body.data.category.id as string;

      const dupA = await request(server)
        .post('/api/v1/inventory/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'apparel' });
      expect(dupA.status).toBe(409);

      const resB = await request(server)
        .post('/api/v1/inventory/categories')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'Apparel' });
      expect(resB.status).toBe(201);
      catB1Id = resB.body.data.category.id as string;
    });

    it('supports search, pagination, and update', async () => {
      const second = await request(server)
        .post('/api/v1/inventory/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Accessories' });
      expect(second.status).toBe(201);

      const listRes = await request(server)
        .get('/api/v1/inventory/categories')
        .query({ page: 1, limit: 1, search: 'app' })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.items).toHaveLength(1);
      expect(listRes.body.data.items[0].id).toBe(catA1Id);
      expect(listRes.body.data.pagination.total).toBe(1);

      const updateRes = await request(server)
        .patch(`/api/v1/inventory/categories/${catA1Id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Apparel & Fashion' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.category.name).toBe('Apparel & Fashion');
    });

    it('enforces multi-tenant isolation and soft-archives categories', async () => {
      const foreignRead = await request(server)
        .get(`/api/v1/inventory/categories/${catB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(foreignRead.status).toBe(404);

      const foreignUpdate = await request(server)
        .patch(`/api/v1/inventory/categories/${catB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Hacked' });
      expect(foreignUpdate.status).toBe(404);

      const foreignDelete = await request(server)
        .delete(`/api/v1/inventory/categories/${catB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(foreignDelete.status).toBe(404);

      const archiveRes = await request(server)
        .delete(`/api/v1/inventory/categories/${catA1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.archived).toBe(true);

      const archivedList = await request(server)
        .get('/api/v1/inventory/categories')
        .query({ includeArchived: 'true' })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(archivedList.status).toBe(200);
      expect(
        archivedList.body.data.items.some(
          (c: { id: string }) => c.id === catA1Id,
        ),
      ).toBe(true);
    });
  });

  describe('Warehouses', () => {
    it('creates warehouses with normalized codes and rejects duplicates per org', async () => {
      const resA = await request(server)
        .post('/api/v1/inventory/warehouses')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Gudang Utama', code: 'wh-main', address: 'Jakarta' });
      expect(resA.status).toBe(201);
      expect(resA.body.data.warehouse.code).toBe('WH-MAIN');
      whA1Id = resA.body.data.warehouse.id as string;

      const dupCode = await request(server)
        .post('/api/v1/inventory/warehouses')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Gudang Lain', code: 'WH-MAIN' });
      expect(dupCode.status).toBe(409);

      const dupName = await request(server)
        .post('/api/v1/inventory/warehouses')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'gudang utama', code: 'WH-2' });
      expect(dupName.status).toBe(409);

      const resB = await request(server)
        .post('/api/v1/inventory/warehouses')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'Gudang Utama', code: 'WH-MAIN' });
      expect(resB.status).toBe(201);
      whB1Id = resB.body.data.warehouse.id as string;
    });

    it('enforces multi-tenant isolation on warehouses', async () => {
      const readForeign = await request(server)
        .get(`/api/v1/inventory/warehouses/${whB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(readForeign.status).toBe(404);

      const updateForeign = await request(server)
        .patch(`/api/v1/inventory/warehouses/${whB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Hacked WH' });
      expect(updateForeign.status).toBe(404);

      const deleteForeign = await request(server)
        .delete(`/api/v1/inventory/warehouses/${whB1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(deleteForeign.status).toBe(404);
    });

    it('blocks deactivating warehouse with positive stock and allows when stock is zero', async () => {
      const product = await prisma.product.create({
        data: {
          organizationId: orgAId,
          name: 'Kaos Nuvora',
          baseUnit: 'pcs',
        },
      });
      const variant = await prisma.productVariant.create({
        data: {
          organizationId: orgAId,
          productId: product.id,
          name: 'Default',
          sku: `KAOS-${suffix}`,
          isDefault: true,
        },
      });
      const balance = await prisma.stockBalance.create({
        data: {
          organizationId: orgAId,
          warehouseId: whA1Id,
          variantId: variant.id,
          onHand: 10,
        },
      });

      const blocked = await request(server)
        .delete(`/api/v1/inventory/warehouses/${whA1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(blocked.status).toBe(409);

      await prisma.stockBalance.update({
        where: { id: balance.id },
        data: { onHand: 0 },
      });

      const deactivated = await request(server)
        .delete(`/api/v1/inventory/warehouses/${whA1Id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(deactivated.status).toBe(200);
      expect(deactivated.body.data.status).toBe('INACTIVE');
    });
  });
});
