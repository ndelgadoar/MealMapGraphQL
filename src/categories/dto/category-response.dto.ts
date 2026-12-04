import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType('Category')
export class CategoryResponse {
  @Field(() => ID)
  id: string;

  @Field(() => String, { description: 'Nombre único (sin distinguir mayúsculas)' })
  name: string;
}
