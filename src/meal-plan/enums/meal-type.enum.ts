import { registerEnumType } from '@nestjs/graphql';

export enum MealType {
  BREAKFAST = 'BREAKFAST',
  LUNCH = 'LUNCH',
  DINNER = 'DINNER',
  SNACK = 'SNACK',
}

registerEnumType(MealType, { name: 'MealType', description: 'Momento del día de una comida' });
