import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WarehouseStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehouseQueryDto } from './dto/warehouse-query.dto';

function normalizeCode(code?: string | null): string | null {
  const trimmed = code?.trim().toUpperCase();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureUniqueNameAndCode(
    organizationId: string,
    name?: string,
    code?: string | null,
    excludeId?: string,
  ): Promise<void> {
    if (name) {
      const dupName = await this.prisma.warehouse.findFirst({
        where: {
          organizationId,
          ...(excludeId ? { id: { not: excludeId } } : {}),
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (dupName) {
        throw new ConflictException(`Warehouse "${name}" already exists`);
      }
    }

    if (code) {
      const dupCode = await this.prisma.warehouse.findFirst({
        where: {
          organizationId,
          ...(excludeId ? { id: { not: excludeId } } : {}),
          code: { equals: code, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (dupCode) {
        throw new ConflictException(
          `Warehouse code "${code}" already exists`,
        );
      }
    }
  }

  async create(organizationId: string, dto: CreateWarehouseDto) {
    const name = dto.name.trim();
    const code = normalizeCode(dto.code);

    await this.ensureUniqueNameAndCode(organizationId, name, code);

    return this.prisma.warehouse.create({
      data: {
        organizationId,
        name,
        code,
        address: dto.address?.trim() || null,
        description: dto.description?.trim() || null,
        status: dto.status ?? WarehouseStatus.ACTIVE,
      },
    });
  }

  async findAll(organizationId: string, query: WarehouseQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const sortField = query.sort ?? 'name';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'desc' ? 'desc' : 'asc';

    const where: Prisma.WarehouseWhereInput = {
      organizationId,
      ...(query.includeArchived ? {} : { deletedAt: null }),
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { address: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.warehouse.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortField]: order },
      }),
      this.prisma.warehouse.count({ where }),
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

  async findOne(organizationId: string, warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!warehouse) {
      throw new NotFoundException('Warehouse not found');
    }

    return warehouse;
  }

  async update(
    organizationId: string,
    warehouseId: string,
    dto: UpdateWarehouseDto,
  ) {
    const existing = await this.prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundException('Warehouse not found');
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : undefined;
    const nextCode =
      dto.code !== undefined ? normalizeCode(dto.code) : undefined;

    await this.ensureUniqueNameAndCode(
      organizationId,
      nextName && nextName.toLowerCase() !== existing.name.toLowerCase()
        ? nextName
        : undefined,
      nextCode && nextCode !== existing.code ? nextCode : undefined,
      existing.id,
    );

    return this.prisma.warehouse.update({
      where: {
        id_organizationId: {
          id: existing.id,
          organizationId,
        },
      },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(nextCode !== undefined ? { code: nextCode } : {}),
        ...(dto.address !== undefined
          ? { address: dto.address?.trim() || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async deactivate(organizationId: string, warehouseId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.warehouse.findFirst({
        where: {
          id: warehouseId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true, name: true },
      });

      if (!existing) {
        throw new NotFoundException('Warehouse not found');
      }

      const positiveBalance = await tx.stockBalance.findFirst({
        where: {
          organizationId,
          warehouseId: existing.id,
          onHand: { gt: 0 },
        },
        select: { id: true },
      });

      if (positiveBalance) {
        throw new ConflictException(
          'Cannot deactivate a warehouse that still holds positive stock. Transfer or adjust stock first.',
        );
      }

      const updated = await tx.warehouse.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: {
          status: WarehouseStatus.INACTIVE,
          deletedAt: new Date(),
        },
      });

      return {
        deactivated: true,
        id: updated.id,
        status: updated.status,
      };
    });
  }
}
