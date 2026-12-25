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
  process.env.JWT_ACCESS_SECRET || 'nuvora-crm-e2e-access-secret-123';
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

describe('CRM Module & Multi-Tenant Isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let server: Server;

  const suffix = Date.now();
  let orgAId = '';
  let orgBId = '';
  let userAId = '';
  let staffAId = '';
  let userBId = '';
  let tokenA = '';
  let tokenStaffA = '';
  let tokenB = '';

  let tagAId = '';
  let tagBId = '';
  let customerA1Id = '';
  let customerB1Id = '';
  let noteA1Id = '';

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
        data: { name: 'CRM Org A', slug: `crm-org-a-${suffix}` },
      }),
      prisma.organization.create({
        data: { name: 'CRM Org B', slug: `crm-org-b-${suffix}` },
      }),
    ]);
    orgAId = orgA.id;
    orgBId = orgB.id;

    const [userA, staffA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Owner A',
          email: `owner-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Staff A',
          email: `staff-a-${suffix}@nuvora.test`,
          passwordHash: 'hash',
          activeOrganizationId: orgAId,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Owner B',
          email: `owner-b-${suffix}@nuvora.test`,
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

    [tokenA, tokenStaffA, tokenB] = await Promise.all([
      jwtService.signAsync(
        { sub: userAId, email: userA.email },
        { secret: TEST_ACCESS_SECRET },
      ),
      jwtService.signAsync(
        { sub: staffAId, email: staffA.email },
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
      if (prisma) {
        const orgIds = [orgAId, orgBId].filter(Boolean);
        const userIds = [userAId, staffAId, userBId].filter(Boolean);

        if (orgIds.length > 0) {
          await prisma.customerActivity.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
          await prisma.customerNote.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
          await prisma.customerTag.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
          await prisma.customer.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
          await prisma.tag.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
          await prisma.membership.deleteMany({
            where: { organizationId: { in: orgIds } },
          });
        }
        if (userIds.length > 0) {
          await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        }
        if (orgIds.length > 0) {
          await prisma.organization.deleteMany({
            where: { id: { in: orgIds } },
          });
        }
      }
    } finally {
      if (app) await app.close();
      else if (prisma) await prisma.$disconnect();
    }
  }, 30000);

  it('creates tags scoped to each organization and rejects duplicates within the same org', async () => {
    const resA = await request(server)
      .post('/api/v1/tags')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'VIP', color: '#f59e0b' });
    expect(resA.status).toBe(201);
    tagAId = resA.body.data.tag.id as string;

    const dupA = await request(server)
      .post('/api/v1/tags')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'vip' });
    expect(dupA.status).toBe(409);

    const resB = await request(server)
      .post('/api/v1/tags')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'VIP', color: '#6366f1' });
    expect(resB.status).toBe(201);
    tagBId = resB.body.data.tag.id as string;
  });

  it('blocks assigning foreign org member and attaching foreign org tag', async () => {
    const badAssignee = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Bad Assignee', assignedToId: userBId });
    expect(badAssignee.status).toBe(403);

    const badTag = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Bad Tag', tagIds: [tagBId] });
    expect(badTag.status).toBe(404);
  });

  it('creates customer in Org A and Org B and warns on duplicate email/phone within the same org', async () => {
    const resA1 = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        customerType: 'INDIVIDUAL',
        name: 'Andi Pratama',
        email: 'andi@example.com',
        phone: '+628123456789',
        city: 'Semarang',
        source: 'SOCIAL_MEDIA',
        status: 'LEAD',
        assignedToId: staffAId,
        tagIds: [tagAId],
      });
    expect(resA1.status).toBe(201);
    expect(resA1.body.meta.duplicateWarning).toBe(false);
    customerA1Id = resA1.body.data.customer.id as string;

    const resA2 = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        customerType: 'BUSINESS',
        name: 'PT Andi Sejahtera',
        companyName: 'PT Andi Sejahtera',
        email: 'andi@example.com',
        phone: '+628123456789',
        source: 'REFERRAL',
        status: 'PROSPECT',
      });
    expect(resA2.status).toBe(201);
    expect(resA2.body.meta.duplicateWarning).toBe(true);
    expect(resA2.body.meta.possibleDuplicates).toHaveLength(1);
    expect(resA2.body.meta.possibleDuplicates[0].id).toBe(customerA1Id);
    expect(resA2.body.meta.possibleDuplicates[0].matchedFields).toEqual([
      'email',
      'phone',
    ]);

    const resB1 = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Andi Org B',
        email: 'andi@example.com',
        phone: '+628123456789',
      });
    expect(resB1.status).toBe(201);
    expect(resB1.body.meta.duplicateWarning).toBe(false);
    customerB1Id = resB1.body.data.customer.id as string;
  });

  it('enforces multi-tenant isolation across read, update, and archive', async () => {
    const readForeign = await request(server)
      .get(`/api/v1/customers/${customerB1Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readForeign.status).toBe(404);

    const updateForeign = await request(server)
      .patch(`/api/v1/customers/${customerB1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Hacked Name' });
    expect(updateForeign.status).toBe(404);

    const deleteForeign = await request(server)
      .delete(`/api/v1/customers/${customerB1Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteForeign.status).toBe(404);
  });

  it('supports search, status filter, tag filter, and pagination', async () => {
    const listRes = await request(server)
      .get('/api/v1/customers')
      .query({ page: 1, limit: 10, search: 'Pratama', tag: tagAId })
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].id).toBe(customerA1Id);
    expect(listRes.body.data.pagination.total).toBe(1);
  });

  it('updates status, manages notes with RBAC, and keeps activities append-only', async () => {
    const statusRes = await request(server)
      .patch(`/api/v1/customers/${customerA1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'CUSTOMER' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.customer.status).toBe('CUSTOMER');

    // Owner creates note
    const noteRes = await request(server)
      .post(`/api/v1/customers/${customerA1Id}/notes`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ content: 'Interested in bulk order' });
    expect(noteRes.status).toBe(201);
    noteA1Id = noteRes.body.data.note.id as string;

    // Staff cannot edit Owner's note
    const staffEdit = await request(server)
      .patch(`/api/v1/customers/${customerA1Id}/notes/${noteA1Id}`)
      .set('Authorization', `Bearer ${tokenStaffA}`)
      .send({ content: 'Unauthorized edit' });
    expect(staffEdit.status).toBe(403);

    // Owner can edit own note
    const ownerEdit = await request(server)
      .patch(`/api/v1/customers/${customerA1Id}/notes/${noteA1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ content: 'Confirmed bulk order interest' });
    expect(ownerEdit.status).toBe(200);

    // Activities contain CREATED, STATUS_CHANGED, NOTE_ADDED
    const activitiesRes = await request(server)
      .get(`/api/v1/customers/${customerA1Id}/activities`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(activitiesRes.status).toBe(200);
    const types = activitiesRes.body.data.items.map(
      (a: { type: string }) => a.type,
    );
    expect(types).toContain('CREATED');
    expect(types).toContain('STATUS_CHANGED');
    expect(types).toContain('NOTE_ADDED');

    // Activity is append-only (no PATCH/DELETE route)
    const firstActivityId = activitiesRes.body.data.items[0].id as string;
    const deleteActivity = await request(server)
      .delete(`/api/v1/customers/${customerA1Id}/activities/${firstActivityId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteActivity.status).toBe(404);
  });

  it('computes CRM overview metrics excluding soft-deleted customers', async () => {
    const beforeArchive = await request(server)
      .get('/api/v1/crm/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(beforeArchive.status).toBe(200);
    expect(beforeArchive.body.data).toEqual({
      totalCustomers: 2,
      newLeads: 0,
      prospects: 1,
      activeCustomers: 1,
      inactiveCustomers: 0,
    });

    const archiveRes = await request(server)
      .delete(`/api/v1/customers/${customerA1Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(archiveRes.status).toBe(200);

    const afterArchive = await request(server)
      .get('/api/v1/crm/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterArchive.status).toBe(200);
    expect(afterArchive.body.data).toEqual({
      totalCustomers: 1,
      newLeads: 0,
      prospects: 1,
      activeCustomers: 0,
      inactiveCustomers: 0,
    });

    // Archived customer cannot be fetched anymore
    const archivedGet = await request(server)
      .get(`/api/v1/customers/${customerA1Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(archivedGet.status).toBe(404);
  });
});
