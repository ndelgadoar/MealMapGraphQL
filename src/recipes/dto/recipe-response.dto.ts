import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { CategoryResponse } from '../../categories/dto/category-response.dto.js';
import { Unit } from '../enums/unit.enum.js';

@ObjectType('RecipeLine')
export class RecipeLineResponse {
  @Field(() => ID)
  ingredientId: string;

  @Field(() => String, { description: 'Nombre del ingrediente' })
  name: string;

  @Field(() => Float, { description: 'Cantidad para la receta completa' })
  quantity: number;

  @Field(() => Unit)
  unit: Unit;
}

@ObjectType('Recipe')
export class RecipeSummaryResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String, { nullable: true })
  description: string | null;

  @Field(() => Int, { description: 'Tiempo de preparación en minutos' })
  prepTimeMinutes: number;

  @Field(() => Int, { description: 'Porciones que rinde la receta completa' })
  servingSize: number;

  @Field(() => Float, { description: 'Calorías por porción (kcal), calculadas por el servidor' })
  calories: number;

  @Field(() => Float, { description: 'Proteína por porción (g)' })
  protein: number;

  @Field(() => Float, { description: 'Carbohidratos por porción (g)' })
  carbs: number;

  @Field(() => Float, { description: 'Grasas por porción (g)' })
  fat: number;

  @Field(() => CategoryResponse)
  category: CategoryResponse;

  // Se resuelve en RecipesResolver: en los listados no viene cargado
  @Field(() => [RecipeLineResponse], {
    description: 'Ingredientes de la receta completa, ordenados por nombre',
  })
  ingredients?: RecipeLineResponse[];
}

export class RecipeDetailResponse extends RecipeSummaryResponse {
  declare ingredients: RecipeLineResponse[];
}
