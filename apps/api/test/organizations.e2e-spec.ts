import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/database/prisma.service';
import { OrganizationRole } from '@prisma/client';
import { Server } from 'http';
import { JwtService } from '@nestjs/jwt';

const TEST_JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.JWT_ACCESS_SECRET ||
  'nuvora-test-secret-key-123';
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ACCESS_SECRET = TEST_JWT_SECRET;

interface OrgTestResponse {
  success: boolean;
  message?: string;
  data: {
    id?: string;
    organization?: {
      id: string;
      name: string;
      slug: string;
    };
  };
}

describe('OrganizationsController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let accessToken!: string;
  let userId!: string;
  let targetOrganizationId: string;

  const testEmail = 'qa@nuvora.id';
  const testOrgSlug = 'nuvora-qa-studio';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
    await app.init();

    // Setup: Bersihkan hanya data milik test ini
    await prisma.activity.deleteMany({
      where: {
        OR: [
          { user: { email: testEmail } },
          { organization: { slug: { startsWith: testOrgSlug } } },
        ],
      },
    });
    await prisma.membership.deleteMany({
      where: {
        OR: [
          { user: { email: testEmail } },
          { organization: { slug: { startsWith: testOrgSlug } } },
        ],
      },
    });
    await prisma.organization.deleteMany({
      where: { slug: { startsWith: testOrgSlug } },
    });
    await prisma.user.deleteMany({ where: { email: testEmail } });

    const testUser = await prisma.user.create({
      data: {
        email: testEmail,
        name: 'QA Tester',
        passwordHash: 'dummy-hashed-password',
      },
    });

    userId = testUser.id;

    // ganti dummy token dengan token jwt yang valid
    accessToken = await jwtService.signAsync(
      {
        sub: testUser.id,
        email: testUser.email,
      },
      {
        secret: TEST_JWT_SECRET,
      },
    );
  });

  afterAll(async () => {
    await prisma.activity.deleteMany({
      where: {
        OR: [
          ...(userId ? [{ userId }] : []),
          ...(targetOrganizationId
            ? [{ organizationId: targetOrganizationId }]
            : []),
        ],
      },
    });
    await prisma.membership.deleteMany({
      where: {
        OR: [
          ...(userId ? [{ userId }] : []),
          ...(targetOrganizationId
            ? [{ organizationId: targetOrganizationId }]
            : []),
        ],
      },
    });
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await prisma.organization.deleteMany({
      where: { slug: { startsWith: testOrgSlug } },
    });
    await app.close();
  });

  describe('POST /api/v1/organizations (Create)', () => {
    it('should create organization, set OWNER role, and update active context', async () => {
      const server = app.getHttpServer() as Server;
      const res = await request(server)
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Nuvora QA Studio',
          industry: 'Technology',
        });

      const body = res.body as OrgTestResponse;

      expect(res.status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data.organization!.slug).toBe('nuvora-qa-studio');

      targetOrganizationId = body.data.organization!.id;

      // Validasi Database Transaction
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: targetOrganizationId,
          },
        },
      });
      expect(membership?.role).toBe(OrganizationRole.OWNER);

      const updatedUser = await prisma.user.findUnique({
        where: { id: userId },
      });
      expect(updatedUser?.activeOrganizationId).toBe(targetOrganizationId);
    });
  });

  describe('POST /api/v1/organizations/switch (Switch)', () => {
    it('should block switching to an unowned/foreign organization', async () => {
      const server = app.getHttpServer() as Server;
      const res = await request(server)
        .post('/api/v1/organizations/switch')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organizationId: 'random-uuid-123' });

      const body = res.body as OrgTestResponse;

      expect(res.status).toBe(403);
      expect(body.message).toContain('access to this organization');
    });

    it('should switch active context to a valid organization', async () => {
      const server = app.getHttpServer() as Server;
      const res = await request(server)
        .post('/api/v1/organizations/switch')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organizationId: targetOrganizationId });

      expect(res.status).toBe(201);
      const body = res.body as OrgTestResponse;
      expect(body.data.id).toBe(targetOrganizationId);
    });
  });

  describe('PATCH /api/v1/organizations/current (Update & RBAC)', () => {
    it('should allow OWNER to update organization details', async () => {
      const server = app.getHttpServer() as Server;
      const res = await request(server)
        .patch('/api/v1/organizations/current')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Nuvora QA Studio Updated' });

      expect(res.status).toBe(200);
      const body = res.body as OrgTestResponse;
      expect(body.data.organization!.name).toBe('Nuvora QA Studio Updated');
    });

    it('should block STAFF from updating organization details', async () => {
      // Setup: Ubah role user menjadi STAFF secara paksa via Prisma
      await prisma.membership.update({
        where: {
          userId_organizationId: {
            userId,
            organizationId: targetOrganizationId,
          },
        },
        data: { role: OrganizationRole.STAFF },
      });

      const server = app.getHttpServer() as Server;
      const res = await request(server)
        .patch('/api/v1/organizations/current')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Hacked Organization Name' });

      expect(res.status).toBe(403); // RolesGuard bekerja
    });
  });
});
