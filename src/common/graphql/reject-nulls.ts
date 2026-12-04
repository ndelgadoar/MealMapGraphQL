import { BadRequestException } from '@nestjs/common';

// En las actualizaciones parciales GraphQL deja enviar `campo: null`. Para los campos que no
// admiten null se rechaza con 400 en lugar de dejar que llegue a la base de datos.
export function rejectNulls<T extends object>(
  input: T,
  nullable: readonly (keyof T)[] = [],
): T {
  for (const [key, value] of Object.entries(input)) {
    if (value === null && !nullable.includes(key as keyof T)) {
      throw new BadRequestException(`El campo "${key}" no puede ser null`);
    }
  }
  return input;
}
