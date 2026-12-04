import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsInt, IsUUID, Max, Min } from 'class-validator';
import { MealType } from '../enums/meal-type.enum.js';

// Cambia la receta de una comida concreta (día + tipo de comida) de un plan
@InputType('UpdateMealPlanEntryInput')
export class UpdateMealPlanEntryDto {
  @Field(() => ID, { description: 'Plan que se modifica' })
  @IsUUID()
  mealPlanId: string;

  @Field(() => Int, { description: '1 = lunes ... 7 = domingo' })
  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek: number;

  @Field(() => MealType)
  @IsEnum(MealType)
  mealType: MealType;

  @Field(() => ID, { description: 'Receta nueva para esa comida' })
  @IsUUID()
  recipeId: string;
}
