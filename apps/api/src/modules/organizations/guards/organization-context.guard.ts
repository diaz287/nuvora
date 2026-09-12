import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type {
  NuvoraRequest,
  OrganizationContext,
} from '../../auth/interfaces/auth.types';

@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<NuvoraRequest>();
    const user = request.user;

    // 1. Pastikan pengguna sudah melewati AccessTokenGuard
    if (!user || !user.id) {
      throw new UnauthorizedException('User not authenticated');
    }

    // 2. Ambil activeOrganizationId terbaru langsung dari database
    const currentUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { activeOrganizationId: true },
    });

    if (!currentUser?.activeOrganizationId) {
      throw new BadRequestException('No active organization selected');
    }

    // 3. Validasi keanggotaan pengguna di organisasi tersebut
    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: currentUser.activeOrganizationId,
        },
      },
      include: {
        organization: true,
      },
    });

    // Blokir jika bukan anggota atau jika organisasi sudah dihapus (soft-delete)
    if (!membership || membership.organization.deletedAt) {
      throw new ForbiddenException(
        'Organization access denied or organization is deleted',
      );
    }

    // 4. Suntikkan konteks yang bersih ke dalam request
    const organizationContext: OrganizationContext = {
      id: membership.organization.id,
      name: membership.organization.name,
      slug: membership.organization.slug,
      role: membership.role, // Tipe datanya otomatis terbaca sebagai OrganizationRole
    };

    request.organization = organizationContext;

    return true;
  }
}
