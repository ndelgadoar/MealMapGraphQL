import { InputType, PartialType } from '@nestjs/graphql';
import { CreateIngredientDto } from './create-ingredient.dto.js';

// Mismas reglas que al crear, pero todos los campos son opcionales.
// Si cambia algún macro o gramsPerUnit se recalculan las recetas que usan el ingrediente.
@InputType('UpdateIngredientInput')
export class UpdateIngredientDto extends PartialType(CreateIngredientDto) {}
