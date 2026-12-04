import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { getRequest } from '../../common/graphql/gql-request.js';
import { AuthenticatedUser } from '../interfaces/jwt-payload.interface.js';

// Uso: @CurrentUser() user: AuthenticatedUser  (en operaciones protegidas con JwtAuthGuard)
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser =>
    getRequest<{ user: AuthenticatedUser }>(ctx).user,
);
