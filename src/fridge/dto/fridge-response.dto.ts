import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { CategoryResponse } from '../../categories/dto/category-response.dto.js';

@ObjectType('FridgeItem')
export class FridgeItemResponse {
  @Field(() => ID)
  ingredientId: string;

  @Field(() => String)
  name: string;
}

@ObjectType('SuggestedRecipe')
export class SuggestedRecipeResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => Int)
  prepTimeMinutes: number;

  @Field(() => Float, { description: 'Calorías por porción (kcal)' })
  calories: number;

  @Field(() => Float, { description: 'Proteína por porción (g)' })
  protein: number;

  @Field(() => Float, { description: 'Carbohidratos por porción (g)' })
  carbs: number;

  @Field(() => Float, { description: 'Grasas por porción (g)' })
  fat: number;

  @Field(() => CategoryResponse)
  category: CategoryResponse;
}

@ObjectType('MissingIngredient')
export class MissingIngredientResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;
}

@ObjectType('FridgeSuggestion')
export class FridgeSuggestionResponse {
  @Field(() => SuggestedRecipeResponse)
  recipe: SuggestedRecipeResponse;

  @Field(() => Int, { description: 'Ingredientes de la receta que están en la nevera' })
  matchedIngredients: number;

  @Field(() => Int, { description: 'Ingredientes que usa la receta' })
  totalIngredients: number;

  @Field(() => [MissingIngredientResponse], { description: 'Vacío si se puede preparar' })
  missingIngredients: MissingIngredientResponse[];

  @Field(() => Boolean, { description: 'true si están todos los ingredientes' })
  canPrepare: boolean;
}
