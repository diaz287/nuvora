import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string) {
    return this.prisma.tag.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            customerTags: {
              where: {
                customer: { deletedAt: null },
              },
            },
          },
        },
      },
    });
  }

  async create(organizationId: string, dto: CreateTagDto) {
    const name = dto.name.trim();

    const existing = await this.prisma.tag.findFirst({
      where: {
        organizationId,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(`Tag "${name}" already exists`);
    }

    return this.prisma.tag.create({
      data: {
        organizationId,
        name,
        color: dto.color?.trim() || null,
      },
    });
  }

  async update(organizationId: string, tagId: string, dto: UpdateTagDto) {
    const existing = await this.prisma.tag.findFirst({
      where: { id: tagId, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Tag not found');
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : undefined;
    if (nextName && nextName.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.prisma.tag.findFirst({
        where: {
          organizationId,
          id: { not: existing.id },
          name: { equals: nextName, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(`Tag "${nextName}" already exists`);
      }
    }

    return this.prisma.tag.update({
      where: {
        id_organizationId: {
          id: existing.id,
          organizationId,
        },
      },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(dto.color !== undefined ? { color: dto.color?.trim() || null } : {}),
      },
    });
  }

  async remove(organizationId: string, tagId: string) {
    const existing = await this.prisma.tag.findFirst({
      where: { id: tagId, organizationId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Tag not found');
    }

    await this.prisma.tag.delete({
      where: {
        id_organizationId: {
          id: existing.id,
          organizationId,
        },
      },
    });

    return { deleted: true, id: existing.id };
  }
}
