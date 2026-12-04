import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { getRequest } from '../../common/graphql/gql-request.js';

// Valida el JWT del header Authorization: Bearer <token> también en resolvers de GraphQL
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    return getRequest(context);
  }
}
