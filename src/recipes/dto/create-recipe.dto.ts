import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { RecipeIngredientLineDto } from './recipe-ingredient-line.dto.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Los macros no se envían: el servidor los calcula a partir de los ingredientes
@InputType('CreateRecipeInput')
export class CreateRecipeDto {
  @Field(() => String, { description: 'Entre 2 y 120 caracteres, único sin distinguir mayúsculas' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @Field(() => Int, { description: 'Minutos de preparación (1 a 600)' })
  @IsInt()
  @Min(1)
  @Max(600)
  prepTimeMinutes: number;

  @Field(() => Int, { description: 'Porciones que rinde la receta completa (1 a 50)' })
  @IsInt()
  @Min(1)
  @Max(50)
  servingSize: number;

  @Field(() => ID)
  @IsUUID()
  categoryId: string;

  @Field(() => [RecipeIngredientLineDto], {
    description: 'Al menos un ingrediente; un mismo ingrediente no puede repetirse',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique((line: RecipeIngredientLineDto) => line?.ingredientId, {
    message: 'Un ingrediente no puede repetirse en la misma receta',
  })
  @ValidateNested({ each: true })
  @Type(() => RecipeIngredientLineDto)
  ingredients: RecipeIngredientLineDto[];
}
