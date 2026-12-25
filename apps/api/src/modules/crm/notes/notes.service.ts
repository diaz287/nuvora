import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CustomerActivityType, OrganizationRole } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

const ADMIN_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.ADMIN,
];

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureCustomerExists(
    organizationId: string,
    customerId: string,
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
  }

  async findAll(organizationId: string, customerId: string) {
    await this.ensureCustomerExists(organizationId, customerId);

    return this.prisma.customerNote.findMany({
      where: {
        organizationId,
        customerId,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });
  }

  async create(
    organizationId: string,
    customerId: string,
    userId: string,
    dto: CreateNoteDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
        where: {
          id: customerId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found');
      }

      const content = dto.content.trim();

      const note = await tx.customerNote.create({
        data: {
          organizationId,
          customerId,
          userId,
          content,
        },
        include: {
          user: {
            select: { id: true, name: true, avatarUrl: true },
          },
        },
      });

      await tx.customerActivity.create({
        data: {
          organizationId,
          customerId,
          userId,
          type: CustomerActivityType.NOTE_ADDED,
          title: 'Note added',
          description:
            content.length > 140 ? `${content.slice(0, 140)}...` : content,
          metadata: { noteId: note.id },
        },
      });

      return note;
    });
  }

  async update(
    organizationId: string,
    customerId: string,
    noteId: string,
    userId: string,
    role: OrganizationRole,
    dto: UpdateNoteDto,
  ) {
    const existing = await this.prisma.customerNote.findFirst({
      where: {
        id: noteId,
        customerId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundException('Note not found');
    }

    if (existing.userId !== userId && !ADMIN_ROLES.includes(role)) {
      throw new ForbiddenException(
        'You do not have permission to edit this note',
      );
    }

    return this.prisma.customerNote.update({
      where: { id: existing.id },
      data: { content: dto.content.trim() },
      include: {
        user: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });
  }

  async archive(
    organizationId: string,
    customerId: string,
    noteId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    const existing = await this.prisma.customerNote.findFirst({
      where: {
        id: noteId,
        customerId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundException('Note not found');
    }

    if (existing.userId !== userId && !ADMIN_ROLES.includes(role)) {
      throw new ForbiddenException(
        'You do not have permission to delete this note',
      );
    }

    await this.prisma.customerNote.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    return { archived: true, id: existing.id };
  }
}
