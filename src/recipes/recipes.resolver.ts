import { ParseUUIDPipe, UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { rejectNulls } from '../common/graphql/reject-nulls.js';
import { Role } from '../users/enums/role.enum.js';
import { CreateRecipeDto } from './dto/create-recipe.dto.js';
import { ListRecipesQueryDto } from './dto/list-recipes-query.dto.js';
import {
  RecipeLineResponse,
  RecipeSummaryResponse,
} from './dto/recipe-response.dto.js';
import { UpdateRecipeDto } from './dto/update-recipe.dto.js';
import { RecipesService } from './recipes.service.js';

@Resolver(() => RecipeSummaryResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
export class RecipesResolver {
  constructor(private readonly recipesService: RecipesService) {}

  @Query(() => [RecipeSummaryResponse], {
    description: 'Recetas ordenadas por nombre. Los filtros son opcionales y se combinan.',
  })
  recipes(@Args() query: ListRecipesQueryDto) {
    return this.recipesService.findAll(query);
  }

  @Query(() => RecipeSummaryResponse)
  recipe(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    return this.recipesService.findOne(id);
  }

  // Los ingredientes solo se consultan si el cliente los pide: en un listado que no los
  // incluya no se hace ninguna consulta extra. Si ya vienen cargados (detalle) se reutilizan.
  @ResolveField(() => [RecipeLineResponse])
  async ingredients(@Parent() recipe: RecipeSummaryResponse) {
    if (recipe.ingredients) return recipe.ingredients;
    return (await this.recipesService.findOne(recipe.id)).ingredients;
  }

  @Mutation(() => RecipeSummaryResponse, {
    description: 'Crea una receta (solo ADMIN). Los macros por porción los calcula el servidor.',
  })
  @Roles(Role.ADMIN)
  createRecipe(@Args('input') input: CreateRecipeDto) {
    return this.recipesService.create(input);
  }

  @Mutation(() => RecipeSummaryResponse, {
    description: 'Edita una receta (solo ADMIN). Si se envía ingredients, reemplaza todas las líneas.',
  })
  @Roles(Role.ADMIN)
  updateRecipe(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateRecipeDto,
  ) {
    return this.recipesService.update(id, rejectNulls(input, ['description']));
  }

  @Mutation(() => Boolean, {
    description: 'Elimina una receta y sus líneas (solo ADMIN). CONFLICT si está en algún plan semanal.',
  })
  @Roles(Role.ADMIN)
  async deleteRecipe(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    await this.recipesService.remove(id);
    return true;
  }
}
