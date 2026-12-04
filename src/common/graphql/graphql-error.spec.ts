import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { formatGraphQLError } from './graphql-error.js';

const format = (original: unknown, extensions: Record<string, unknown> = {}) =>
  formatGraphQLError(
    { message: 'mensaje original', extensions },
    { originalError: original },
  );

describe('formatGraphQLError', () => {
  it.each([
    [new UnauthorizedException('Credenciales inválidas'), 'UNAUTHENTICATED', 401],
    [new ForbiddenException('Sin permiso'), 'FORBIDDEN', 403],
    [new NotFoundException('No existe'), 'NOT_FOUND', 404],
    [new ConflictException('Repetido'), 'CONFLICT', 409],
    [new BadRequestException('Dato inválido'), 'BAD_USER_INPUT', 400],
  ])('traduce %j a un código estable', (error, code, status) => {
    const result = format(error);

    expect(result.message).toBe(error.message);
    expect(result.extensions).toEqual({ code, status });
  });

  it('agrega validationErrors cuando falla la validación de los datos', () => {
    const result = format(
      new BadRequestException(['email must be an email', 'password is too short']),
    );

    expect(result.message).toBe('Los datos enviados no son válidos');
    expect(result.extensions).toEqual({
      code: 'BAD_USER_INPUT',
      status: 400,
      validationErrors: ['email must be an email', 'password is too short'],
    });
  });

  it('conserva el código de los errores propios de GraphQL', () => {
    const result = format(undefined, { code: 'GRAPHQL_VALIDATION_FAILED' });

    expect(result.extensions).toEqual({ code: 'GRAPHQL_VALIDATION_FAILED', status: 400 });
  });

  it('responde INTERNAL_SERVER_ERROR (500) con un error inesperado', () => {
    const result = format(new Error('boom'));

    expect(result.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR', status: 500 });
  });
});
