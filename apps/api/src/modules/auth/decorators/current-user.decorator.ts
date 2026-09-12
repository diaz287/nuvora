import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { NuvoraRequest, AuthUser } from '../interfaces/auth.types';

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<NuvoraRequest>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
