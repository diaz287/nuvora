import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type {
  NuvoraRequest,
  OrganizationContext,
} from '../../auth/interfaces/auth.types';

export const CurrentOrganization = createParamDecorator(
  (data: keyof OrganizationContext | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<NuvoraRequest>();
    const organization = request.organization as OrganizationContext;

    if (!organization) {
      return null;
    }

    return data ? organization[data] : organization;
  },
);
