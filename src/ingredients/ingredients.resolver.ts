import { ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { rejectNulls } from '../common/graphql/reject-nulls.js';
import { Role } from '../users/enums/role.enum.js';
import { CreateIngredientDto } from './dto/create-ingredient.dto.js';
import { IngredientResponse } from './dto/ingredient-response.dto.js';
import { ListIngredientsQueryDto } from './dto/list-ingredients-query.dto.js';
import { UpdateIngredientDto } from './dto/update-ingredient.dto.js';
import { IngredientsService } from './ingredients.service.js';

@Resolver(() => IngredientResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
export class IngredientsResolver {
  constructor(private readonly ingredientsService: IngredientsService) {}

  @Query(() => [IngredientResponse], { description: 'Ingredientes ordenados por nombre; search filtra por nombre' })
  ingredients(@Args() query: ListIngredientsQueryDto) {
    return this.ingredientsService.findAll(query.search, query);
  }

  @Query(() => IngredientResponse)
  ingredient(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    return this.ingredientsService.findOne(id);
  }

  @Mutation(() => IngredientResponse, { description: 'Crea un ingrediente (solo ADMIN)' })
  @Roles(Role.ADMIN)
  createIngredient(@Args('input') input: CreateIngredientDto) {
    return this.ingredientsService.create(input);
  }

  @Mutation(() => IngredientResponse, {
    description:
      'Edita un ingrediente (solo ADMIN). Si cambian sus macros o gramsPerUnit se recalculan las recetas que lo usan.',
  })
  @Roles(Role.ADMIN)
  updateIngredient(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateIngredientDto,
  ) {
    return this.ingredientsService.update(id, rejectNulls(input, ['gramsPerUnit']));
  }

  @Mutation(() => Boolean, {
    description: 'Elimina un ingrediente (solo ADMIN). CONFLICT si alguna receta lo usa.',
  })
  @Roles(Role.ADMIN)
  async deleteIngredient(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    await this.ingredientsService.remove(id);
    return true;
  }
}
