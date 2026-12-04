import { Field, Float, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsNumber, IsPositive, IsUUID, Max } from 'class-validator';
import { Unit } from '../enums/unit.enum.js';

// Una línea de ingrediente de la receta; la cantidad es para la receta completa
@InputType('RecipeIngredientInput')
export class RecipeIngredientLineDto {
  @Field(() => ID)
  @IsUUID()
  ingredientId: string;

  @Field(() => Float, { description: 'Cantidad para la receta completa (máx. 2 decimales)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999)
  quantity: number;

  @Field(() => Unit)
  @IsEnum(Unit)
  unit: Unit;
}
