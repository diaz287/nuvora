import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { JwtService } from '@nestjs/jwt';

// 1. Paksa penetapan variabel lingkungan sebelum modul dimuat
const TEST_SECRET = 'nuvora-test-secret-key-123';
process.env.JWT_ACCESS_SECRET = TEST_SECRET;
process.env.JWT_SECRET = TEST_SECRET;

describe('DashboardController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let validToken: string;
  let foreignToken: string;
  let noContextToken: string; // Token baru untuk pengujian spesifik

  const testEmails = [
    'dashboard-owner@nuvora.com',
    'stranger@nuvora.com',
    'nocontext@nuvora.com',
  ];
  const testOrgSlug = 'owner-org';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    jwtService = app.get<JwtService>(JwtService);

    // Pembersihan scoped hanya untuk data milik test ini
    await prisma.membership.deleteMany({
      where: {
        OR: [
          { user: { email: { in: testEmails } } },
          { organization: { slug: testOrgSlug } },
        ],
      },
    });
    await prisma.organization.deleteMany({ where: { slug: testOrgSlug } });
    await prisma.user.deleteMany({ where: { email: { in: testEmails } } });

    // Setup Org
    const org = await prisma.organization.create({
      data: { name: 'Owner Org', slug: testOrgSlug },
    });

    // 2. Setup Pengguna Utama (Pastikan activeOrganizationId diset di DB)
    const user = await prisma.user.create({
      data: {
        email: 'dashboard-owner@nuvora.com',
        name: 'Owner',
        passwordHash: 'hash',
        activeOrganizationId: org.id,
      },
    });

    // Setup Pengguna Asing
    const foreignUser = await prisma.user.create({
      data: {
        email: 'stranger@nuvora.com',
        name: 'Stranger',
        passwordHash: 'hash',
        activeOrganizationId: org.id,
      },
    });

    // 3. Setup Pengguna Nyata TANPA Konteks Organisasi
    const noContextUser = await prisma.user.create({
      data: {
        email: 'nocontext@nuvora.com',
        name: 'No Context',
        passwordHash: 'hash',
        // Sengaja tidak mengisi activeOrganizationId
      },
    });

    await prisma.membership.create({
      data: { userId: user.id, organizationId: org.id, role: 'OWNER' },
    });

    // 4. Generate Tokens menggunakan kunci rahasia yang sama persis
    validToken = jwtService.sign(
      { sub: user.id, email: user.email, activeOrganizationId: org.id },
      { secret: TEST_SECRET },
    );

    foreignToken = jwtService.sign(
      {
        sub: foreignUser.id,
        email: foreignUser.email,
        activeOrganizationId: org.id,
      },
      { secret: TEST_SECRET },
    );

    // Gunakan ID pengguna nyata untuk melewati blokade 401
    noContextToken = jwtService.sign(
      { sub: noContextUser.id, email: noContextUser.email },
      { secret: TEST_SECRET },
    );
  });

  afterAll(async () => {
    await prisma.membership.deleteMany({
      where: {
        OR: [
          { user: { email: { in: testEmails } } },
          { organization: { slug: testOrgSlug } },
        ],
      },
    });
    await prisma.organization.deleteMany({ where: { slug: testOrgSlug } });
    await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
    await app.close();
  });

  describe('GET /api/v1/dashboard', () => {
    it('should reject unauthenticated user (401)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/dashboard');
      expect(res.status).toBe(401);
    });

    it('should reject user without active organization context (400/403)', async () => {
      // Gunakan token dari pengguna nyata yang tidak memiliki ruang kerja aktif
      const res = await request(app.getHttpServer())
        .get('/api/v1/dashboard')
        .set('Authorization', `Bearer ${noContextToken}`);

      expect([400, 403]).toContain(res.status);
    });

    it('should block user from accessing another organization data (403 Security)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dashboard')
        .set('Authorization', `Bearer ${foreignToken}`);

      expect(res.status).toBe(403);
    });

    it('should allow authenticated user to access their scoped dashboard (200 OK)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dashboard')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);

      const body = res.body as {
        success: boolean;
        data: {
          overview: Record<string, unknown>;
          activities: unknown[];
        };
      };

      expect(body.success).toBe(true);
      expect(body.data.overview).toBeDefined();
      expect(body.data.activities).toBeInstanceOf(Array);
    });
  });
});
