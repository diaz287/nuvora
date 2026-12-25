import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryQueryDto } from './dto/category-query.dto';

const CATEGORY_INCLUDE = {
  _count: {
    select: {
      products: {
        where: { deletedAt: null },
      },
    },
  },
} satisfies Prisma.CategoryInclude;

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateCategoryDto) {
    const name = dto.name.trim();

    const existing = await this.prisma.category.findFirst({
      where: {
        organizationId,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(`Category "${name}" already exists`);
    }

    return this.prisma.category.create({
      data: {
        organizationId,
        name,
        description: dto.description?.trim() || null,
      },
      include: CATEGORY_INCLUDE,
    });
  }

  async findAll(organizationId: string, query: CategoryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const sortField = query.sort ?? 'name';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'desc' ? 'desc' : 'asc';

    const where: Prisma.CategoryWhereInput = {
      organizationId,
      ...(query.includeArchived ? {} : { deletedAt: null }),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortField]: order },
        include: CATEGORY_INCLUDE,
      }),
      this.prisma.category.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(organizationId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        organizationId,
        deletedAt: null,
      },
      include: CATEGORY_INCLUDE,
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(
    organizationId: string,
    categoryId: string,
    dto: UpdateCategoryDto,
  ) {
    const existing = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : undefined;
    if (nextName && nextName.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.prisma.category.findFirst({
        where: {
          organizationId,
          id: { not: existing.id },
          name: { equals: nextName, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(`Category "${nextName}" already exists`);
      }
    }

    return this.prisma.category.update({
      where: {
        id_organizationId: {
          id: existing.id,
          organizationId,
        },
      },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
      },
      include: CATEGORY_INCLUDE,
    });
  }

  async archive(organizationId: string, categoryId: string) {
    const existing = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    await this.prisma.category.update({
      where: {
        id_organizationId: {
          id: existing.id,
          organizationId,
        },
      },
      data: { deletedAt: new Date() },
    });

    return { archived: true, id: existing.id };
  }
}
