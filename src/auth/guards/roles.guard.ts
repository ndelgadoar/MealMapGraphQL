import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getRequest } from '../../common/graphql/gql-request.js';
import { Role } from '../../users/enums/role.enum.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../interfaces/jwt-payload.interface.js';

// Debe ir después de JwtAuthGuard: @UseGuards(JwtAuthGuard, RolesGuard)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    // Sin @Roles() la operación no exige un rol específico
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const { user } = getRequest<{ user?: AuthenticatedUser }>(context);
    if (user && requiredRoles.includes(user.role)) return true;

    throw new ForbiddenException(
      `Esta operación requiere uno de estos roles: ${requiredRoles.join(', ')}`,
    );
  }
}
