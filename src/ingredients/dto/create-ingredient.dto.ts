import { Field, Float, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

// Ningún alimento pasa de ~900 kcal ni de 100 g de un macro por cada 100 g
const MAX_PER_100G = 900;
const MAX_GRAMS_PER_UNIT = 5000;

@InputType('CreateIngredientInput')
export class CreateIngredientDto {
  @Field(() => String, { description: 'Entre 2 y 80 caracteres, único sin distinguir mayúsculas' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @Field(() => Float, { description: 'Calorías por 100 g (0 a 900, máx. 2 decimales)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PER_100G)
  caloriesPer100g: number;

  @Field(() => Float, { description: 'Proteína por 100 g (0 a 900, máx. 2 decimales)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PER_100G)
  proteinPer100g: number;

  @Field(() => Float, { description: 'Carbohidratos por 100 g (0 a 900, máx. 2 decimales)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PER_100G)
  carbsPer100g: number;

  @Field(() => Float, { description: 'Grasas por 100 g (0 a 900, máx. 2 decimales)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PER_100G)
  fatPer100g: number;

  @Field(() => Float, {
    nullable: true,
    description:
      "Peso aproximado de una unidad en g. Necesario para usar el ingrediente en 'unidad' dentro de una receta",
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(MAX_GRAMS_PER_UNIT)
  gramsPerUnit?: number | null;
}
