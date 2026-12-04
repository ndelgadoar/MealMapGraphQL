import { InputType, PartialType } from '@nestjs/graphql';
import { CreateRecipeDto } from './create-recipe.dto.js';

// Actualización parcial. Si se envía `ingredients`, reemplaza todas las líneas de la receta.
@InputType('UpdateRecipeInput')
export class UpdateRecipeDto extends PartialType(CreateRecipeDto) {}
