import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrganizationRole } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type {
  NuvoraRequest,
  OrganizationContext,
} from '../../auth/interfaces/auth.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<OrganizationRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Jika endpoint tidak memasang @Roles(), izinkan akses secara bawaan
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<NuvoraRequest>();
    const organization = request.organization as OrganizationContext;

    // Jika karena alasan tertentu context organisasi gagal dimuat, blokir akses
    if (!organization || !organization.role) {
      return false;
    }

    // Validasi apakah peran user saat ini ada di dalam daftar peran yang diizinkan
    return requiredRoles.includes(organization.role);
  }
}
