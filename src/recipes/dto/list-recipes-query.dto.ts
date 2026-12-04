import { ArgsType, Field, Float, ID, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationArgs } from '../../common/dto/pagination.args.js';

// Filtros opcionales del listado de recetas; se combinan entre sí
@ArgsType()
export class ListRecipesQueryDto extends PaginationArgs {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @Field(() => String, { nullable: true, description: 'Nombre contiene (sin distinguir mayúsculas)' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(120)
  search?: string;

  @Field(() => Int, { nullable: true, description: 'Tiempo máximo de preparación (min)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxPrepTime?: number;

  @Field(() => Float, { nullable: true, description: 'Calorías máximas por porción' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxCalories?: number;

  @Field(() => Float, { nullable: true, description: 'Proteína mínima por porción (g)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minProtein?: number;
}
