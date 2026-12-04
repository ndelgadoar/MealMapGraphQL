import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

// Devuelve el request de Express tanto si la ejecución viene de HTTP como de GraphQL.
// En GraphQL el request llega en el contexto que se arma en graphql.config.ts.
export function getRequest<T = Record<string, unknown>>(
  context: ExecutionContext,
): T {
  if (context.getType<string>() === 'graphql') {
    return GqlExecutionContext.create(context).getContext<{ req: T }>().req;
  }
  return context.switchToHttp().getRequest<T>();
}
