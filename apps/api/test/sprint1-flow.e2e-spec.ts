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
  process.env.JWT_ACCESS_SECRET || 'nuvora-e2e-access-secret-123';
const TEST_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'nuvora-e2e-refresh-secret-123';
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

describe('Sprint 1 Happy Path (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const userEmail = `sprint1-${Date.now()}@nuvora.test`;
  const userPassword = 'Password123';
  let userId = '';
  let accessToken = '';
  let refreshCookie = '';
  let organizationId = '';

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
      if (prisma && (userId || organizationId)) {
        await prisma.activity.deleteMany({
          where: {
            OR: [
              ...(userId ? [{ userId }] : []),
              ...(organizationId ? [{ organizationId }] : []),
            ],
          },
        });
        if (userId) {
          await prisma.session.deleteMany({ where: { userId } });
          await prisma.membership.deleteMany({ where: { userId } });
          await prisma.userSetting.deleteMany({ where: { userId } });
          await prisma.user.deleteMany({ where: { id: userId } });
        }
        if (organizationId) {
          await prisma.organization.deleteMany({
            where: { id: organizationId },
          });
        }
      }
    } finally {
      if (app) await app.close();
      else if (prisma) await prisma.$disconnect();
    }
  }, 30000);

  it('rejects invalid registration payload with 422 VALIDATION_ERROR', async () => {
    const res = await request(server).post('/api/v1/auth/register').send({
      name: 'Ab',
      email: 'not-an-email',
      password: 'weak',
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('registers a new user account', async () => {
    const res = await request(server).post('/api/v1/auth/register').send({
      name: 'Budi Santoso',
      email: userEmail,
      password: userPassword,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(userEmail);
    userId = res.body.data.user.id as string;
  });

  it('rejects duplicate registration with 409 CONFLICT', async () => {
    const res = await request(server).post('/api/v1/auth/register').send({
      name: 'Budi Santoso',
      email: userEmail,
      password: userPassword,
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('CONFLICT');
  });

  it('logs in and sets refresh cookie', async () => {
    const res = await request(server).post('/api/v1/auth/login').send({
      email: userEmail,
      password: userPassword,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.accessToken).toBe('string');

    accessToken = res.body.data.accessToken as string;
    const setCookieHeader = res.headers['set-cookie'];
    const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : [];
    const match = cookies.find((c) => c.startsWith('refreshToken='));
    expect(match).toBeDefined();
    refreshCookie = match!.split(';')[0];
  });

  it('returns authenticated user without active organization before onboarding', async () => {
    const res = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.activeOrganizationId).toBeNull();
  });

  it('creates an organization during onboarding and activates it', async () => {
    const res = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'PT Nuvora Digital',
        industry: 'Technology',
        companySize: '11-50',
        country: 'Indonesia',
        timezone: 'Asia/Jakarta',
        currency: 'IDR',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.organization.slug).toBe('pt-nuvora-digital');
    organizationId = res.body.data.organization.id as string;

    const meRes = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.activeOrganizationId).toBe(organizationId);
  });

  it('loads dashboard scoped to the new organization', async () => {
    const res = await request(server)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.overview).toBeDefined();
    expect(Array.isArray(res.body.data.activities)).toBe(true);
  });

  it('reads and updates user profile and settings', async () => {
    const getRes = await request(server)
      .get('/api/v1/profile')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(getRes.status).toBe(200);

    const patchProfile = await request(server)
      .patch('/api/v1/profile')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Budi Updated' });
    expect(patchProfile.status).toBe(200);

    const patchSettings = await request(server)
      .patch('/api/v1/profile/settings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        theme: 'DARK',
        language: 'en',
        timezone: 'Asia/Jakarta',
        notifications: false,
      });
    expect(patchSettings.status).toBe(200);
    expect(patchSettings.body.data.settings.theme).toBe('DARK');
  });

  it('reads and updates organization settings', async () => {
    const listRes = await request(server)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].isActive).toBe(true);

    const currentRes = await request(server)
      .get('/api/v1/organizations/current')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(currentRes.status).toBe(200);
    expect(currentRes.body.data.membership.role).toBe('OWNER');

    const updateRes = await request(server)
      .patch('/api/v1/organizations/current')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'PT Nuvora Digital Nusantara' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.organization.name).toBe(
      'PT Nuvora Digital Nusantara',
    );
  });

  it('logs out, revokes refresh token, logs back in, and reaches dashboard again', async () => {
    const logoutRes = await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshCookie);
    expect(logoutRes.status).toBe(200);

    const refreshRes = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(401);
    expect(refreshRes.body.code).toBe('AUTH_REQUIRED');

    const reLoginRes = await request(server).post('/api/v1/auth/login').send({
      email: userEmail,
      password: userPassword,
    });
    expect(reLoginRes.status).toBe(200);
    const newAccessToken = reLoginRes.body.data.accessToken as string;

    const dashboardRes = await request(server)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${newAccessToken}`);
    expect(dashboardRes.status).toBe(200);
    expect(dashboardRes.body.success).toBe(true);
  });
});
