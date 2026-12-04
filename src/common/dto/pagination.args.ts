import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 200;

// Paginación opcional de los listados: sin `limit` se devuelven todos (como antes).
@ArgsType()
export class PaginationArgs {
  @Field(() => Int, {
    nullable: true,
    description: `Cantidad máxima de resultados (1 a ${MAX_PAGE_SIZE}). Sin valor se devuelven todos`,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Cuántos resultados saltar desde el inicio (por defecto 0)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  offset?: number;
}

// Convierte los argumentos de paginación en las opciones `take` / `skip` de TypeORM
export function toPage({ limit, offset }: PaginationArgs = {}) {
  return { take: limit, skip: offset };
}
