import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ActivityType } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const passwordHash = await argon2.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email,
        passwordHash,
        settings: {
          create: {},
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    await this.prisma.activity.create({
      data: {
        userId: user.id,
        type: ActivityType.REGISTER,
        entityType: 'USER',
        entityId: user.id,
        metadata: { action: 'REGISTER' },
      },
    });

    return {
      success: true,
      message: 'Account created successfully',
      data: { user },
    };
  }

  async login(dto: LoginDto, meta: { ipAddress?: string; userAgent?: string }) {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await argon2.verify(
      user.passwordHash,
      dto.password,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens(user.id, user.email);
    const refreshTokenHash = await argon2.hash(tokens.refreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.prisma.session.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });

    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt,
      },
    });

    await this.prisma.activity.create({
      data: {
        userId: user.id,
        type: ActivityType.LOGIN,
        entityType: 'SESSION',
        metadata: { ip: meta.ipAddress, userAgent: meta.userAgent },
      },
    });

    return {
      success: true,
      message: 'Login successful',
      data: {
        accessToken: tokens.accessToken,
        expiresIn: 900,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      },
      rawRefreshToken: tokens.refreshToken,
    };
  }

  async refreshTokens(
    rawRefreshToken: string,
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    let payload: { sub: string; email: string };
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const sessions = await this.prisma.session.findMany({
      where: {
        userId: payload.sub,
        expiresAt: { gt: new Date() },
      },
    });

    let matchedSession: (typeof sessions)[0] | null = null;
    for (const session of sessions) {
      const isMatch = await argon2.verify(
        session.refreshTokenHash,
        rawRefreshToken,
      );
      if (isMatch) {
        matchedSession = session;
        break;
      }
    }

    if (!matchedSession) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.prisma.session.delete({
      where: { id: matchedSession.id },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const newTokens = await this.generateTokens(user.id, user.email);
    const newRefreshTokenHash = await argon2.hash(newTokens.refreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: newRefreshTokenHash,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt,
      },
    });

    return {
      success: true,
      message: 'Token refreshed successfully',
      data: {
        accessToken: newTokens.accessToken,
        expiresIn: 900,
      },
      rawRefreshToken: newTokens.refreshToken,
    };
  }

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) {
      return { success: true, message: 'Logged out successfully' };
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
      }>(rawRefreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      const sessions = await this.prisma.session.findMany({
        where: { userId: payload.sub },
      });

      for (const session of sessions) {
        const isMatch = await argon2.verify(
          session.refreshTokenHash,
          rawRefreshToken,
        );
        if (isMatch) {
          await this.prisma.session.delete({ where: { id: session.id } });
          break;
        }
      }
    } catch {
      // Abaikan jika token rusak/kedaluwarsa saat logout
    }

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        activeOrganizationId: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '30d') as '30d',
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
