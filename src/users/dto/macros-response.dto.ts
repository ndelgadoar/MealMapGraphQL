import { Field, Int, ObjectType } from '@nestjs/graphql';

// Metas diarias del usuario; son null mientras no las configure
@ObjectType('MacroGoals')
export class MacrosResponseDto {
  @Field(() => Int, { nullable: true, description: 'Calorías por día (kcal)' })
  dailyCalories: number | null;

  @Field(() => Int, { nullable: true, description: 'Proteína por día (g)' })
  dailyProtein: number | null;

  @Field(() => Int, { nullable: true, description: 'Carbohidratos por día (g)' })
  dailyCarbs: number | null;

  @Field(() => Int, { nullable: true, description: 'Grasas por día (g)' })
  dailyFat: number | null;
}
