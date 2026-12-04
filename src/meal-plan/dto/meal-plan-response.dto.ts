import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { Unit } from '../../recipes/enums/unit.enum.js';
import { MealType } from '../enums/meal-type.enum.js';

@ObjectType('MacroTotals')
export class MacroTotalsResponse {
  @Field(() => Float, { description: 'kcal' })
  calories: number;

  @Field(() => Float, { description: 'g' })
  protein: number;

  @Field(() => Float, { description: 'g' })
  carbs: number;

  @Field(() => Float, { description: 'g' })
  fat: number;
}

@ObjectType('PlanRecipe')
export class PlanRecipeResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => Int)
  prepTimeMinutes: number;

  @Field(() => Float, { description: 'Calorías por porción (kcal)' })
  calories: number;

  @Field(() => Float)
  protein: number;

  @Field(() => Float)
  carbs: number;

  @Field(() => Float)
  fat: number;
}

@ObjectType('PlanMeal')
export class PlanMealResponse {
  @Field(() => MealType)
  mealType: MealType;

  @Field(() => PlanRecipeResponse)
  recipe: PlanRecipeResponse;
}

@ObjectType('PlanDay')
export class PlanDayResponse {
  @Field(() => Int, { description: '1 = lunes ... 7 = domingo' })
  dayOfWeek: number;

  @Field(() => [PlanMealResponse], { description: 'Desayuno, almuerzo, cena y snack, en ese orden' })
  meals: PlanMealResponse[];

  @Field(() => MacroTotalsResponse, { description: 'Totales de macros del día' })
  totals: MacroTotalsResponse;
}

@ObjectType('WeeklyPlan')
export class WeeklyPlanResponse {
  @Field(() => ID)
  id: string;

  @Field(() => ID, { description: 'Dueño del plan' })
  userId: string;

  @Field(() => String, { description: 'Lunes de la semana (YYYY-MM-DD)' })
  weekStartDate: string;

  @Field(() => [PlanDayResponse])
  days: PlanDayResponse[];
}

@ObjectType('ShoppingItem')
export class ShoppingItemResponse {
  @Field(() => ID)
  ingredientId: string;

  @Field(() => String)
  name: string;

  @Field(() => Int, { description: 'Cantidad entera, redondeada hacia arriba' })
  quantity: number;

  @Field(() => Unit)
  unit: Unit;

  @Field(() => String, { description: 'Texto listo para mostrar, p. ej. "1,06 kg de pechuga de pollo"' })
  label: string;
}

@ObjectType('ShoppingList')
export class ShoppingListResponse {
  @Field(() => String)
  weekStartDate: string;

  @Field(() => [ShoppingItemResponse])
  items: ShoppingItemResponse[];
}
