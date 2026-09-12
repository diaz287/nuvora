import { Request } from 'express';
import { OrganizationRole } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  activeOrganizationId?: string | null;
}

export interface OrganizationContext {
  id: string;
  name: string;
  slug: string;
  role: OrganizationRole;
}

export interface NuvoraRequest extends Request {
  user: AuthUser;
  organization?: OrganizationContext;
}
