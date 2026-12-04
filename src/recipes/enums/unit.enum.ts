import { registerEnumType } from '@nestjs/graphql';

export enum Unit {
  GRAMS = 'g',
  MILLILITERS = 'ml',
  UNIT = 'unidad',
}

registerEnumType(Unit, {
  name: 'Unit',
  description: 'Unidad de medida de un ingrediente en una receta',
  valuesMap: {
    GRAMS: { description: 'Gramos' },
    MILLILITERS: { description: 'Mililitros (se calcula como gramos)' },
    UNIT: { description: 'Unidades (el ingrediente necesita gramsPerUnit)' },
  },
});
