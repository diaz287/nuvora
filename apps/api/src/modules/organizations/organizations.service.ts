import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { SwitchOrganizationDto } from './dto/switch-organization.dto';
import slugify from 'slugify';
import { OrganizationRole, ActivityType } from '@prisma/client';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const slug = await this.generateUniqueSlug(dto.name);

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: dto.name,
          slug,
          industry: dto.industry,
          companySize: dto.companySize,
          country: dto.country ?? 'Indonesia',
          timezone: dto.timezone ?? 'Asia/Jakarta',
          currency: dto.currency ?? 'IDR',
        },
      });

      await tx.membership.create({
        data: {
          userId,
          organizationId: organization.id,
          role: OrganizationRole.OWNER,
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: {
          activeOrganizationId: organization.id,
        },
      });

      await tx.activity.create({
        data: {
          userId,
          organizationId: organization.id,
          type: ActivityType.CREATE_ORGANIZATION,
          entityType: 'Organization',
          entityId: organization.id,
          metadata: {
            name: organization.name,
          },
        },
      });

      return {
        success: true,
        message: 'Organization created successfully',
        data: { organization },
      };
    });
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const baseSlug = slugify(name, { lower: true, strict: true });
    let slug = baseSlug;
    let counter = 2;

    while (await this.prisma.organization.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  async findMyOrganizations(userId: string, activeOrgId?: string | null) {
    const memberships = await this.prisma.membership.findMany({
      where: {
        userId,
        organization: { deletedAt: null },
      },
      include: { organization: true },
      orderBy: { organization: { name: 'asc' } },
    });

    const items = memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role,
      isActive: m.organization.id === activeOrgId,
    }));

    return {
      success: true,
      data: { items },
    };
  }

  async getCurrent(userId: string, activeOrgId?: string | null) {
    if (!activeOrgId) {
      throw new NotFoundException('No active organization selected');
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId: activeOrgId } },
      include: { organization: true },
    });

    if (!membership || membership.organization.deletedAt) {
      throw new ForbiddenException(
        'You do not have access to this organization',
      );
    }

    return {
      success: true,
      message: 'Organization retrieved successfully',
      data: {
        organization: membership.organization,
        membership: {
          role: membership.role,
          joinedAt: membership.joinedAt,
        },
      },
    };
  }

  async updateCurrent(
    userId: string,
    activeOrgId: string | null,
    dto: UpdateOrganizationDto,
  ) {
    if (!activeOrgId)
      throw new NotFoundException('No active organization selected');

    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId: activeOrgId } },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    const organization = await this.prisma.organization.update({
      where: { id: activeOrgId },
      data: { ...dto },
    });

    await this.prisma.activity.create({
      data: {
        userId,
        organizationId: activeOrgId,
        type: ActivityType.UPDATE_ORGANIZATION,
        entityType: 'Organization',
        entityId: activeOrgId,
        metadata: {
          changedFields: Object.keys(dto),
        },
      },
    });

    return {
      success: true,
      message: 'Organization updated successfully',
      data: { organization },
    };
  }

  async switchOrganization(userId: string, dto: SwitchOrganizationDto) {
    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId: dto.organizationId },
      },
      include: { organization: true },
    });

    if (!membership || membership.organization.deletedAt) {
      throw new ForbiddenException(
        'You do not have access to this organization',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { activeOrganizationId: dto.organizationId },
    });

    return {
      success: true,
      message: 'Switched to organization successfully',
      data: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        role: membership.role,
      },
    };
  }
}
