import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { ActivityType } from '@prisma/client';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        settings: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...userData } = user;
    return {
      user: {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        avatarUrl: userData.avatarUrl,
        emailVerifiedAt: userData.emailVerifiedAt,
        lastLoginAt: userData.lastLoginAt,
      },
      settings: userData.settings,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name,
        avatarUrl: dto.avatarUrl,
      },
    });

    await this.prisma.activity.create({
      data: {
        userId,
        type: ActivityType.UPDATE_PROFILE,
        entityType: 'USER',
        entityId: userId,
        metadata: {
          changedFields: Object.keys(dto),
        },
      },
    });

    return {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      avatarUrl: updatedUser.avatarUrl,
    };
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto) {
    const updatedSettings = await this.prisma.userSetting.upsert({
      where: { userId },
      update: {
        theme: dto.theme,
        language: dto.language,
        timezone: dto.timezone,
        notifications: dto.notifications,
      },
      create: {
        userId,
        theme: dto.theme ?? 'SYSTEM',
        language: dto.language ?? 'id',
        timezone: dto.timezone ?? 'Asia/Jakarta',
        notifications: dto.notifications ?? true,
      },
    });

    // Optionally log activity for settings update
    await this.prisma.activity.create({
      data: {
        userId,
        type: ActivityType.UPDATE_PROFILE,
        entityType: 'USER_SETTING',
        entityId: updatedSettings.id,
        metadata: {
          changedFields: Object.keys(dto),
        },
      },
    });

    return updatedSettings;
  }
}
