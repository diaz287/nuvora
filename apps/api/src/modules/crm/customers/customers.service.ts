import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomerActivityType,
  CustomerStatus,
  CustomerType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { CustomerQueryDto } from './dto/customer-query.dto';

export interface DuplicateCandidate {
  id: string;
  name: string;
  matchedFields: Array<'email' | 'phone'>;
}

const CUSTOMER_LIST_INCLUDE = {
  assignedTo: {
    select: { id: true, name: true, email: true, avatarUrl: true },
  },
  customerTags: {
    include: {
      tag: {
        select: { id: true, name: true, color: true },
      },
    },
  },
} satisfies Prisma.CustomerInclude;

const CUSTOMER_DETAIL_INCLUDE = {
  assignedTo: {
    select: { id: true, name: true, email: true, avatarUrl: true },
  },
  customerTags: {
    include: {
      tag: {
        select: { id: true, name: true, color: true },
      },
    },
  },
  notes: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' as const },
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  },
  activities: {
    orderBy: { createdAt: 'desc' as const },
    take: 30,
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  },
} satisfies Prisma.CustomerInclude;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateAssignee(
    tx: Prisma.TransactionClient,
    organizationId: string,
    assignedToId: string,
  ): Promise<void> {
    const membership = await tx.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: assignedToId,
          organizationId,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'Assignee is not a member of this organization',
      );
    }
  }

  private async validateTagIds(
    tx: Prisma.TransactionClient,
    organizationId: string,
    tagIds: string[],
  ): Promise<string[]> {
    const uniqueTagIds = [...new Set(tagIds)];
    if (uniqueTagIds.length === 0) return [];

    const validTags = await tx.tag.findMany({
      where: {
        organizationId,
        id: { in: uniqueTagIds },
      },
      select: { id: true },
    });

    if (validTags.length !== uniqueTagIds.length) {
      throw new NotFoundException(
        'One or more tags were not found in this organization',
      );
    }

    return uniqueTagIds;
  }

  private async findPossibleDuplicates(
    tx: Prisma.TransactionClient,
    organizationId: string,
    email?: string | null,
    phone?: string | null,
    excludeCustomerId?: string,
  ): Promise<DuplicateCandidate[]> {
    const normalizedEmail = email?.trim().toLowerCase() || null;
    const normalizedPhone = phone?.trim() || null;

    if (!normalizedEmail && !normalizedPhone) {
      return [];
    }

    const orConditions: Prisma.CustomerWhereInput[] = [];
    if (normalizedEmail) {
      orConditions.push({
        email: { equals: normalizedEmail, mode: 'insensitive' },
      });
    }
    if (normalizedPhone) {
      orConditions.push({ phone: normalizedPhone });
    }

    const matches = await tx.customer.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(excludeCustomerId ? { id: { not: excludeCustomerId } } : {}),
        OR: orConditions,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
      take: 5,
    });

    return matches.map((match) => {
      const matchedFields: Array<'email' | 'phone'> = [];
      if (
        normalizedEmail &&
        match.email &&
        match.email.toLowerCase() === normalizedEmail
      ) {
        matchedFields.push('email');
      }
      if (normalizedPhone && match.phone === normalizedPhone) {
        matchedFields.push('phone');
      }
      return {
        id: match.id,
        name: match.name,
        matchedFields,
      };
    });
  }

  async create(
    organizationId: string,
    userId: string,
    dto: CreateCustomerDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.assignedToId) {
        await this.validateAssignee(tx, organizationId, dto.assignedToId);
      }

      const tagIds = dto.tagIds
        ? await this.validateTagIds(tx, organizationId, dto.tagIds)
        : [];

      const email = dto.email?.trim().toLowerCase();
      const phone = dto.phone?.trim();

      const possibleDuplicates = await this.findPossibleDuplicates(
        tx,
        organizationId,
        email,
        phone,
      );

      const { tagIds: _unusedTagIds, ...customerData } = dto;
      void _unusedTagIds;

      const customer = await tx.customer.create({
        data: {
          organizationId,
          customerType: customerData.customerType ?? CustomerType.INDIVIDUAL,
          name: customerData.name.trim(),
          companyName: customerData.companyName?.trim() || null,
          email: email || null,
          phone: phone || null,
          address: customerData.address?.trim() || null,
          city: customerData.city?.trim() || null,
          country: customerData.country?.trim() || 'Indonesia',
          source: customerData.source ?? null,
          sourceDetail: customerData.sourceDetail?.trim() || null,
          status: customerData.status ?? CustomerStatus.LEAD,
          assignedToId: customerData.assignedToId ?? null,
          customerTags:
            tagIds.length > 0
              ? {
                  create: tagIds.map((tagId) => ({
                    tag: {
                      connect: {
                        id_organizationId: {
                          id: tagId,
                          organizationId,
                        },
                      },
                    },
                  })),
                }
              : undefined,
        },
        include: CUSTOMER_LIST_INCLUDE,
      });

      await tx.customerActivity.create({
        data: {
          organizationId,
          customerId: customer.id,
          userId,
          type: CustomerActivityType.CREATED,
          title: 'Customer created',
          description: `${customer.name} was added to CRM.`,
        },
      });

      return {
        customer,
        duplicateWarning: possibleDuplicates.length > 0,
        possibleDuplicates,
      };
    });
  }

  async findAll(organizationId: string, query: CustomerQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const sortField = query.sort ?? 'createdAt';
    const orderBy: Prisma.CustomerOrderByWithRelationInput = {
      [sortField]: order,
    };

    const where: Prisma.CustomerWhereInput = {
      organizationId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { customerType: query.type } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(query.tag
        ? {
            customerTags: {
              some: {
                organizationId,
                tagId: query.tag,
              },
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search } },
              { companyName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: CUSTOMER_LIST_INCLUDE,
      }),
      this.prisma.customer.count({ where }),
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

  async findOne(organizationId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        organizationId,
        deletedAt: null,
      },
      include: CUSTOMER_DETAIL_INCLUDE,
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }

  async update(
    organizationId: string,
    userId: string,
    customerId: string,
    dto: UpdateCustomerDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: {
          id: customerId,
          organizationId,
          deletedAt: null,
        },
      });

      if (!existing) {
        throw new NotFoundException('Customer not found');
      }

      if (dto.assignedToId) {
        await this.validateAssignee(tx, organizationId, dto.assignedToId);
      }

      const tagIds =
        dto.tagIds !== undefined
          ? await this.validateTagIds(tx, organizationId, dto.tagIds)
          : undefined;

      const nextEmail =
        dto.email !== undefined
          ? dto.email?.trim().toLowerCase() || null
          : undefined;
      const nextPhone =
        dto.phone !== undefined ? dto.phone?.trim() || null : undefined;

      const possibleDuplicates =
        nextEmail !== undefined || nextPhone !== undefined
          ? await this.findPossibleDuplicates(
              tx,
              organizationId,
              nextEmail !== undefined ? nextEmail : existing.email,
              nextPhone !== undefined ? nextPhone : existing.phone,
              existing.id,
            )
          : [];

      if (tagIds !== undefined) {
        await tx.customerTag.deleteMany({
          where: { organizationId, customerId: existing.id },
        });
        if (tagIds.length > 0) {
          await tx.customerTag.createMany({
            data: tagIds.map((tagId) => ({
              organizationId,
              customerId: existing.id,
              tagId,
            })),
          });
        }
      }

      const data: Prisma.CustomerUncheckedUpdateInput = {};
      if (dto.customerType !== undefined) data.customerType = dto.customerType;
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.companyName !== undefined)
        data.companyName = dto.companyName?.trim() || null;
      if (nextEmail !== undefined) data.email = nextEmail;
      if (nextPhone !== undefined) data.phone = nextPhone;
      if (dto.address !== undefined) data.address = dto.address?.trim() || null;
      if (dto.city !== undefined) data.city = dto.city?.trim() || null;
      if (dto.country !== undefined)
        data.country = dto.country.trim() || 'Indonesia';
      if (dto.source !== undefined) data.source = dto.source;
      if (dto.sourceDetail !== undefined)
        data.sourceDetail = dto.sourceDetail?.trim() || null;
      if (dto.status !== undefined) data.status = dto.status;
      if (dto.assignedToId !== undefined) data.assignedToId = dto.assignedToId;

      const updated = await tx.customer.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data,
        include: CUSTOMER_LIST_INCLUDE,
      });

      const changedFields = Object.keys(data);
      if (tagIds !== undefined) changedFields.push('tags');

      if (dto.status !== undefined && dto.status !== existing.status) {
        await tx.customerActivity.create({
          data: {
            organizationId,
            customerId: existing.id,
            userId,
            type: CustomerActivityType.STATUS_CHANGED,
            title: 'Status changed',
            description: `${existing.status} → ${dto.status}`,
            metadata: {
              fromStatus: existing.status,
              toStatus: dto.status,
            },
          },
        });
      }

      const nonStatusFields = changedFields.filter((f) => f !== 'status');
      if (nonStatusFields.length > 0) {
        await tx.customerActivity.create({
          data: {
            organizationId,
            customerId: existing.id,
            userId,
            type: CustomerActivityType.UPDATED,
            title: 'Customer updated',
            description: `Updated fields: ${nonStatusFields.join(', ')}`,
            metadata: { changedFields: nonStatusFields },
          },
        });
      }

      return {
        customer: updated,
        duplicateWarning: possibleDuplicates.length > 0,
        possibleDuplicates,
      };
    });
  }

  async updateStatus(
    organizationId: string,
    userId: string,
    customerId: string,
    status: CustomerStatus,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: {
          id: customerId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true, status: true },
      });

      if (!existing) {
        throw new NotFoundException('Customer not found');
      }

      const updated = await tx.customer.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: { status },
        include: CUSTOMER_LIST_INCLUDE,
      });

      if (existing.status !== status) {
        await tx.customerActivity.create({
          data: {
            organizationId,
            customerId: existing.id,
            userId,
            type: CustomerActivityType.STATUS_CHANGED,
            title: 'Status changed',
            description: `${existing.status} → ${status}`,
            metadata: {
              fromStatus: existing.status,
              toStatus: status,
            },
          },
        });
      }

      return updated;
    });
  }

  async archive(organizationId: string, userId: string, customerId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: {
          id: customerId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true, name: true },
      });

      if (!existing) {
        throw new NotFoundException('Customer not found');
      }

      await tx.customer.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: { deletedAt: new Date() },
      });

      await tx.customerActivity.create({
        data: {
          organizationId,
          customerId: existing.id,
          userId,
          type: CustomerActivityType.UPDATED,
          title: 'Customer archived',
          description: `${existing.name} was archived.`,
        },
      });

      return { archived: true, id: existing.id };
    });
  }

  async getOverview(organizationId: string) {
    const grouped = await this.prisma.customer.groupBy({
      by: ['status'],
      where: {
        organizationId,
        deletedAt: null,
      },
      _count: {
        _all: true,
      },
    });

    const counts: Record<CustomerStatus, number> = {
      LEAD: 0,
      PROSPECT: 0,
      CUSTOMER: 0,
      INACTIVE: 0,
    };

    for (const row of grouped) {
      counts[row.status] = row._count._all;
    }

    const totalCustomers =
      counts.LEAD + counts.PROSPECT + counts.CUSTOMER + counts.INACTIVE;

    return {
      totalCustomers,
      newLeads: counts.LEAD,
      prospects: counts.PROSPECT,
      activeCustomers: counts.CUSTOMER,
      inactiveCustomers: counts.INACTIVE,
    };
  }
}
