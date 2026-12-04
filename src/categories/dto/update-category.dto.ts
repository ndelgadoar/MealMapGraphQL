import { InputType, PartialType } from '@nestjs/graphql';
import { CreateCategoryDto } from './create-category.dto.js';

// Mismas reglas que al crear, pero todos los campos son opcionales
@InputType('UpdateCategoryInput')
export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
