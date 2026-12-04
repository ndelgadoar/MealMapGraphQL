import { HttpException } from '@nestjs/common';
import type { GraphQLFormattedError } from 'graphql';

// Códigos que ve el cliente en errors[].extensions.code
const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_USER_INPUT',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};

interface NestErrorBody {
  statusCode?: number;
  message?: string | string[];
}

// Unifica el formato de los errores: mensaje legible, `code`, `status` y, cuando la validación
// de los datos de entrada falla, la lista `validationErrors` con cada problema.
export function formatGraphQLError(
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const original = (error as { originalError?: unknown })?.originalError;
  const extensions = (formatted.extensions ?? {}) as Record<string, unknown>;

  let status: number | undefined;
  let body: NestErrorBody | undefined;
  if (original instanceof HttpException) {
    status = original.getStatus();
    const response = original.getResponse();
    body = typeof response === 'string' ? { message: response } : (response as NestErrorBody);
  } else if (extensions.originalError) {
    body = extensions.originalError as NestErrorBody;
    status = body.statusCode;
  }

  // Errores propios de GraphQL (sintaxis, campos inexistentes, tipos incorrectos...)
  if (status === undefined) {
    const code = typeof extensions.code === 'string' ? extensions.code : 'INTERNAL_SERVER_ERROR';
    return {
      message: formatted.message,
      locations: formatted.locations,
      path: formatted.path,
      extensions: { code, status: code === 'INTERNAL_SERVER_ERROR' ? 500 : 400 },
    };
  }

  const messages = Array.isArray(body?.message) ? body.message : undefined;
  return {
    message: messages ? 'Los datos enviados no son válidos' : (body?.message as string) ?? formatted.message,
    locations: formatted.locations,
    path: formatted.path,
    extensions: {
      code: CODE_BY_STATUS[status] ?? 'INTERNAL_SERVER_ERROR',
      status,
      ...(messages ? { validationErrors: messages } : {}),
    },
  };
}
