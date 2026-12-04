import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@ArgsType()
export class AddFridgeIngredientDto {
  @Field(() => ID)
  @IsUUID()
  ingredientId: string;
}
