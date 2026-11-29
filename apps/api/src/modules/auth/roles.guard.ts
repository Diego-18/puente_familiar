import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../../common/auth/decorators';
import type { UserRole } from '../users/users.repository';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const role = context.switchToHttp().getRequest<Request>().auth?.user.role;
    if (!role || !roles.includes(role)) {
      throw new ForbiddenException('No tiene permiso para esta operación');
    }
    return true;
  }
}
