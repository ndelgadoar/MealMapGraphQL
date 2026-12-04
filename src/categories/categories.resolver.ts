import { ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { rejectNulls } from '../common/graphql/reject-nulls.js';
import { Role } from '../users/enums/role.enum.js';
import { CategoriesService } from './categories.service.js';
import { CategoryResponse } from './dto/category-response.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Resolver(() => CategoryResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
export class CategoriesResolver {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Query(() => [CategoryResponse], { description: 'Categorías ordenadas por nombre' })
  categories() {
    return this.categoriesService.findAll();
  }

  @Query(() => CategoryResponse)
  category(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }

  @Mutation(() => CategoryResponse, { description: 'Crea una categoría (solo ADMIN)' })
  @Roles(Role.ADMIN)
  createCategory(@Args('input') input: CreateCategoryDto) {
    return this.categoriesService.create(input);
  }

  @Mutation(() => CategoryResponse, { description: 'Renombra una categoría (solo ADMIN)' })
  @Roles(Role.ADMIN)
  updateCategory(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, rejectNulls(input));
  }

  @Mutation(() => Boolean, {
    description: 'Elimina una categoría (solo ADMIN). CONFLICT si alguna receta la usa.',
  })
  @Roles(Role.ADMIN)
  async deleteCategory(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    await this.categoriesService.remove(id);
    return true;
  }
}
