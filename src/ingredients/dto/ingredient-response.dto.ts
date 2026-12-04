import { Field, Float, ID, ObjectType } from '@nestjs/graphql';

@ObjectType('Ingredient')
export class IngredientResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => Float, { description: 'Calorías por 100 g (kcal)' })
  caloriesPer100g: number;

  @Field(() => Float, { description: 'Proteína por 100 g (g)' })
  proteinPer100g: number;

  @Field(() => Float, { description: 'Carbohidratos por 100 g (g)' })
  carbsPer100g: number;

  @Field(() => Float, { description: 'Grasas por 100 g (g)' })
  fatPer100g: number;

  @Field(() => Float, { nullable: true, description: 'Peso aproximado de una unidad (g)' })
  gramsPerUnit: number | null;
}
