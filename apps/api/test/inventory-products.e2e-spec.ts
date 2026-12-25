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
  process.env.JWT_ACCESS_SECRET || 'nuvora-prod-e2e-access-secret-123';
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

describe('Inventory Phase 3.2B: Products & Variants (e2e)', () => {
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

  let catAId = '';
  let catAArchivedId = '';
  let catBId = '';
  let whAId = '';

  let simpleProductId = '';
  let multiProductId = '';
  let variantMId = '';
  let variantLId = '';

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
        data: { name: 'Prod Org A', slug: `prod-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'Prod Org B', slug: `prod-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Prod Owner A',
          email: `prod-owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Prod Owner B',
          email: `prod-owner-b-${suffix}@nuvora.test`,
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

    const [catA, catArchived, catB, whA] = await Promise.all([
      prisma.category.create({
        data: { organizationId: orgAId, name: 'Apparel' },
      }),
      prisma.category.create({
        data: {
          organizationId: orgAId,
          name: 'Old Category',
          deletedAt: new Date(),
        },
      }),
      prisma.category.create({
        data: { organizationId: orgBId, name: 'Org B Category' },
      }),
      prisma.warehouse.create({
        data: { organizationId: orgAId, name: 'Gudang Utama', code: 'MAIN' },
      }),
    ]);
    catAId = catA.id;
    catAArchivedId = catArchived.id;
    catBId = catB.id;
    whAId = whA.id;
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

  it('creates simple product with auto default variant and normalized uppercase SKU', async () => {
    const res = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Kopi Arabika',
        description: 'Kopi arabika premium',
        baseUnit: 'pcs',
        categoryId: catAId,
        variants: [
          {
            name: 'Default',
            sku: 'kopi-arb-001',
            barcode: '899123456001',
            sellingPrice: '25000.00',
            minStock: '5.000',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.product.variants).toHaveLength(1);
    expect(res.body.data.product.variants[0].sku).toBe('KOPI-ARB-001');
    expect(res.body.data.product.variants[0].isDefault).toBe(true);
    simpleProductId = res.body.data.product.id as string;
  });

  it('creates multi-variant product and rejects invalid default variant configurations', async () => {
    // 0 default variants -> rejected
    const noDefault = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'No Default Shirt',
        baseUnit: 'pcs',
        variants: [
          { name: 'M', sku: 'ND-M', isDefault: false },
          { name: 'L', sku: 'ND-L', isDefault: false },
        ],
      });
    expect(noDefault.status).toBe(400);

    // 2 default variants -> rejected
    const twoDefaults = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Two Default Shirt',
        baseUnit: 'pcs',
        variants: [
          { name: 'M', sku: 'TD-M', isDefault: true },
          { name: 'L', sku: 'TD-L', isDefault: true },
        ],
      });
    expect(twoDefaults.status).toBe(400);

    // Valid multi-variant
    const res = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Kaos Nuvora',
        baseUnit: 'pcs',
        categoryId: catAId,
        variants: [
          {
            name: 'Hitam - M',
            sku: 'kaos-hitam-m',
            sellingPrice: '75000',
            minStock: '5',
            attributes: { color: 'Black', size: 'M' },
            isDefault: true,
          },
          {
            name: 'Hitam - L',
            sku: 'kaos-hitam-l',
            sellingPrice: '75000',
            minStock: '5',
            attributes: { color: 'Black', size: 'L' },
            isDefault: false,
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.product.variants).toHaveLength(2);
    multiProductId = res.body.data.product.id as string;
    const variants = res.body.data.product.variants as Array<{
      id: string;
      sku: string;
    }>;
    variantMId = variants.find((v) => v.sku === 'KAOS-HITAM-M')!.id;
    variantLId = variants.find((v) => v.sku === 'KAOS-HITAM-L')!.id;
  });

  it('rejects duplicate SKU/barcode in same org, allows same SKU in another org, and rejects negative price', async () => {
    const dupSku = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Kopi Duplikat',
        baseUnit: 'pcs',
        variants: [{ name: 'Default', sku: 'KOPI-ARB-001', isDefault: true }],
      });
    expect(dupSku.status).toBe(409);

    const dupBarcode = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Barcode Duplikat',
        baseUnit: 'pcs',
        variants: [
          {
            name: 'Default',
            sku: 'UNIQUE-SKU-1',
            barcode: '899123456001',
            isDefault: true,
          },
        ],
      });
    expect(dupBarcode.status).toBe(409);

    const negPrice = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Negative Price',
        baseUnit: 'pcs',
        variants: [
          {
            name: 'Default',
            sku: 'NEG-PRICE-1',
            sellingPrice: '-500',
            isDefault: true,
          },
        ],
      });
    expect(negPrice.status).toBe(422);

    // Same SKU in Org B is allowed
    const orgBRes = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Kopi Arabika Org B',
        baseUnit: 'pcs',
        variants: [{ name: 'Default', sku: 'KOPI-ARB-001', isDefault: true }],
      });
    expect(orgBRes.status).toBe(201);
  });

  it('rejects foreign or archived category and rolls back transaction on variant conflict', async () => {
    const foreignCat = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Bad Cat Product',
        baseUnit: 'pcs',
        categoryId: catBId,
        variants: [{ name: 'Default', sku: 'BADCAT-1', isDefault: true }],
      });
    expect(foreignCat.status).toBe(404);

    const archivedCat = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Archived Cat Product',
        baseUnit: 'pcs',
        categoryId: catAArchivedId,
        variants: [{ name: 'Default', sku: 'ARCHCAT-1', isDefault: true }],
      });
    expect(archivedCat.status).toBe(404);

    // Rollback test: first variant SKU is new, second clashes with existing
    const rollbackRes = await request(server)
      .post('/api/v1/inventory/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Should Rollback',
        baseUnit: 'pcs',
        variants: [
          { name: 'V1', sku: 'ROLLBACK-NEW-1', isDefault: true },
          { name: 'V2', sku: 'KOPI-ARB-001', isDefault: false },
        ],
      });
    expect(rollbackRes.status).toBe(409);

    const persisted = await prisma.product.findFirst({
      where: { organizationId: orgAId, name: 'Should Rollback' },
    });
    expect(persisted).toBeNull();
  });

  it('supports search by SKU, filtering by category, pagination, and tenant isolation', async () => {
    const searchRes = await request(server)
      .get('/api/v1/inventory/products')
      .query({ search: 'kaos-hitam', categoryId: catAId, page: 1, limit: 10 })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].id).toBe(multiProductId);

    const foreignRead = await request(server)
      .get(`/api/v1/inventory/products/${simpleProductId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(foreignRead.status).toBe(404);
  });

  it('updates variants, switches default variant, and blocks archiving when positive stock exists', async () => {
    const balance = await prisma.stockBalance.create({
      data: {
        organizationId: orgAId,
        warehouseId: whAId,
        variantId: variantLId,
        onHand: 5,
      },
    });

    const blockedVarArchive = await request(server)
      .delete(`/api/v1/inventory/products/${multiProductId}/variants/${variantLId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(blockedVarArchive.status).toBe(409);

    const blockedProdArchive = await request(server)
      .delete(`/api/v1/inventory/products/${multiProductId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(blockedProdArchive.status).toBe(409);

    // Zero out stock -> can archive non-default variant
    await prisma.stockBalance.update({
      where: { id: balance.id },
      data: { onHand: 0 },
    });

    // Switch default from M to L, then archive M
    const switchDefault = await request(server)
      .patch(`/api/v1/inventory/products/${multiProductId}/variants/${variantLId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isDefault: true, sellingPrice: '79000.00' });
    expect(switchDefault.status).toBe(200);
    expect(switchDefault.body.data.variant.isDefault).toBe(true);

    const archiveM = await request(server)
      .delete(`/api/v1/inventory/products/${multiProductId}/variants/${variantMId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(archiveM.status).toBe(200);
    expect(archiveM.body.data.archived).toBe(true);

    // Archive entire product now that stock is 0
    const archiveProd = await request(server)
      .delete(`/api/v1/inventory/products/${multiProductId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(archiveProd.status).toBe(200);
    expect(archiveProd.body.data.archived).toBe(true);
  });
});
