import {
  INestApplication,
  UnprocessableEntityException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { Server } from 'http';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

const TEST_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'nuvora-reg-access-secret-123';
const TEST_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'nuvora-reg-refresh-secret-123';
process.env.JWT_ACCESS_SECRET = TEST_ACCESS_SECRET;
process.env.JWT_REFRESH_SECRET = TEST_REFRESH_SECRET;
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

describe('Cross-Module Regression: Auth → Organization → Dashboard → CRM (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const suffix = Date.now();
  const userEmail = `regression-${suffix}@nuvora.test`;
  const userPassword = 'StrongPassword123';
  let userId = '';
  let accessToken = '';
  let refreshCookie = '';
  let org1Id = '';
  let org2Id = '';
  let tagId = '';
  let customerId = '';
  let noteId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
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
    server = app.getHttpServer() as Server;
  }, 30000);

  afterAll(async () => {
    try {
      const orgIds = [org1Id, org2Id].filter(Boolean);
      if (prisma && orgIds.length > 0) {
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
        await prisma.activity.deleteMany({
          where: {
            OR: [
              { organizationId: { in: orgIds } },
              ...(userId ? [{ userId }] : []),
            ],
          },
        });
        await prisma.membership.deleteMany({
          where: { organizationId: { in: orgIds } },
        });
      }
      if (prisma && userId) {
        await prisma.session.deleteMany({ where: { userId } });
        await prisma.userSetting.deleteMany({ where: { userId } });
        await prisma.user.deleteMany({ where: { id: userId } });
      }
      if (prisma && orgIds.length > 0) {
        await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
      }
    } finally {
      if (app) await app.close();
      else if (prisma) await prisma.$disconnect();
    }
  }, 30000);

  it('1. Auth: registers, logs in, rotates refresh token, and fetches /auth/me', async () => {
    const regRes = await request(server).post('/api/v1/auth/register').send({
      name: 'Regression User',
      email: userEmail,
      password: userPassword,
    });
    expect(regRes.status).toBe(201);
    userId = regRes.body.data.user.id as string;

    const loginRes = await request(server).post('/api/v1/auth/login').send({
      email: userEmail,
      password: userPassword,
    });
    expect(loginRes.status).toBe(200);
    accessToken = loginRes.body.data.accessToken as string;
    const rawLoginCookies = loginRes.headers['set-cookie'];
    const cookies: string[] = Array.isArray(rawLoginCookies)
      ? rawLoginCookies
      : typeof rawLoginCookies === 'string'
        ? [rawLoginCookies]
        : [];
    const match = cookies.find((c) => c.startsWith('refreshToken='));
    expect(match).toBeDefined();
    refreshCookie = match!.split(';')[0];

    await new Promise((r) => setTimeout(r, 1000));
    const refreshRes = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(200);
    accessToken = refreshRes.body.data.accessToken as string;
    const rawNewCookies = refreshRes.headers['set-cookie'];
    const newCookies: string[] = Array.isArray(rawNewCookies)
      ? rawNewCookies
      : typeof rawNewCookies === 'string'
        ? [rawNewCookies]
        : [];
    refreshCookie = newCookies.find((c) => c.startsWith('refreshToken='))!.split(';')[0];

    const meRes = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.activeOrganizationId).toBeNull();

    // Dashboard must be blocked before organization onboarding
    const blockedDash = await request(server)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${accessToken}`);
    expect([400, 403]).toContain(blockedDash.status);
  });

  it('2. Organization: creates Org 1 & Org 2, verifies active context and switching', async () => {
    const createOrg1 = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: `Regression Studio ${suffix}`, industry: 'Retail' });
    expect(createOrg1.status).toBe(201);
    org1Id = createOrg1.body.data.organization.id as string;

    const currentRes = await request(server)
      .get('/api/v1/organizations/current')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(currentRes.status).toBe(200);
    expect(currentRes.body.data.organization.id).toBe(org1Id);
    expect(currentRes.body.data.membership.role).toBe('OWNER');

    const createOrg2 = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: `Regression Branch ${suffix}`, industry: 'F&B' });
    expect(createOrg2.status).toBe(201);
    org2Id = createOrg2.body.data.organization.id as string;

    const switchBack = await request(server)
      .post('/api/v1/organizations/switch')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ organizationId: org1Id });
    expect(switchBack.status).toBe(201);
  });

  it('3. Dashboard: loads scoped overview and recent activities for Org 1', async () => {
    const dashRes = await request(server)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.success).toBe(true);
    expect(dashRes.body.data.overview).toBeDefined();
    expect(dashRes.body.data.activities.length).toBeGreaterThanOrEqual(1);
  });

  it('4. CRM: runs full customer lifecycle in Org 1 and verifies isolation when switching to Org 2', async () => {
    const tagRes = await request(server)
      .post('/api/v1/tags')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Repeat Buyer' });
    expect(tagRes.status).toBe(201);
    tagId = tagRes.body.data.tag.id as string;

    const createRes = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        customerType: 'INDIVIDUAL',
        name: 'Siti Aminah',
        email: 'siti@example.com',
        phone: '+62811222333',
        source: 'MARKETPLACE',
        status: 'LEAD',
        tagIds: [tagId],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.meta.duplicateWarning).toBe(false);
    customerId = createRes.body.data.customer.id as string;

    // Duplicate phone/email allowed with warning
    const dupRes = await request(server)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        customerType: 'BUSINESS',
        name: 'CV Siti Makmur',
        companyName: 'CV Siti Makmur',
        email: 'siti@example.com',
        phone: '+62811222333',
      });
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.meta.duplicateWarning).toBe(true);

    // Status change + note + timeline
    const statusRes = await request(server)
      .patch(`/api/v1/customers/${customerId}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'CUSTOMER' });
    expect(statusRes.status).toBe(200);

    const noteRes = await request(server)
      .post(`/api/v1/customers/${customerId}/notes`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ content: 'Prefers morning delivery' });
    expect(noteRes.status).toBe(201);
    noteId = noteRes.body.data.note.id as string;

    const activitiesRes = await request(server)
      .get(`/api/v1/customers/${customerId}/activities`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(activitiesRes.status).toBe(200);
    const types = activitiesRes.body.data.items.map(
      (a: { type: string }) => a.type,
    );
    expect(types).toEqual(
      expect.arrayContaining(['CREATED', 'STATUS_CHANGED', 'NOTE_ADDED']),
    );

    // Switch to Org 2: Org 1 customer & overview must NOT leak
    await request(server)
      .post('/api/v1/organizations/switch')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ organizationId: org2Id })
      .expect(201);

    const crossOrgGet = await request(server)
      .get(`/api/v1/customers/${customerId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(crossOrgGet.status).toBe(404);

    const org2Overview = await request(server)
      .get('/api/v1/crm/overview')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(org2Overview.status).toBe(200);
    expect(org2Overview.body.data.totalCustomers).toBe(0);

    // Switch back to Org 1, archive customer, verify overview updates
    await request(server)
      .post('/api/v1/organizations/switch')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ organizationId: org1Id })
      .expect(201);

    await request(server)
      .delete(`/api/v1/customers/${customerId}/notes/${noteId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(server)
      .delete(`/api/v1/customers/${customerId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const org1Overview = await request(server)
      .get('/api/v1/crm/overview')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(org1Overview.status).toBe(200);
    expect(org1Overview.body.data.totalCustomers).toBe(1);
  });

  it('5. Logout: clears session and rejects revoked refresh token', async () => {
    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshCookie)
      .expect(200);

    const refreshAfterLogout = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshAfterLogout.status).toBe(401);
  });
});
