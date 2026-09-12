import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/database/prisma.service';

// 1. Buat interface untuk memberi tahu TypeScript bentuk body-nya
interface AuthResponse {
  success: boolean;
  data: {
    user?: { email: string };
    accessToken?: string;
  };
}

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let refreshTokenCookie: string;
  let accessToken: string;

  const testUser = {
    name: 'Diaz Tester',
    email: 'diaz.test@nuvora.com',
    password: 'StrongPassword123!',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

    await app.init();
    prisma = app.get<PrismaService>(PrismaService);

    await prisma.user.deleteMany({ where: { email: testUser.email } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testUser.email } });
    await app.close();
  });

  describe('1. Register Flow', () => {
    it('✓ Password lemah → 400', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ ...testUser, password: '123' })
        .expect(400);
    });

    it('✓ User dapat register', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(201);

      // 2. Terapkan tipe pada res.body
      const body = res.body as AuthResponse;

      expect(body.success).toBe(true);
      expect(body.data.user?.email).toBe(testUser.email);
    });

    it('✓ Email duplicate → 409', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(409);
    });
  });

  describe('2. Login Flow', () => {
    it('✓ User tidak ada → 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'ghost@nuvora.com', password: 'Password123!' })
        .expect(401);
    });

    it('✓ Password salah → 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: 'WrongPassword123!' })
        .expect(401);
    });

    it('✓ Login berhasil & Refresh cookie dibuat', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const body = res.body as AuthResponse;

      expect(body.success).toBe(true);
      expect(body.data.accessToken).toBeDefined();
      accessToken = body.data.accessToken as string;

      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies).toBeDefined();
      refreshTokenCookie = cookies[0].split(';')[0];
    });
  });

  describe('3. Refresh Token Flow', () => {
    it('✓ Invalid token → 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', ['refreshToken=invalid-fake-token'])
        .expect(401);
    });

    it('✓ Token baru dibuat & Token lama hangus (Rotation)', async () => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', [refreshTokenCookie])
        .expect(200);

      const body = res.body as AuthResponse;

      expect(body.success).toBe(true);
      expect(body.data.accessToken).toBeDefined();
      expect(body.data.accessToken).not.toBe(accessToken);

      const newCookies = res.headers['set-cookie'] as unknown as string[];
      const newRefreshTokenCookie = newCookies[0].split(';')[0];
      expect(newRefreshTokenCookie).not.toBe(refreshTokenCookie);

      refreshTokenCookie = newRefreshTokenCookie;
    });
  });

  describe('4. Logout Flow', () => {
    it('✓ Session dihapus & Cookie dibersihkan', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', [refreshTokenCookie])
        .expect(200);

      const body = res.body as AuthResponse;
      expect(body.success).toBe(true);

      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies[0]).toContain('1970');
    });
  });
});
