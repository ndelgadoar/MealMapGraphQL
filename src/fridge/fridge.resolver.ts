import { ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { Role } from '../users/enums/role.enum.js';
import { AddFridgeIngredientDto } from './dto/add-fridge-ingredient.dto.js';
import {
  FridgeItemResponse,
  FridgeSuggestionResponse,
} from './dto/fridge-response.dto.js';
import { SuggestionsQueryDto } from './dto/suggestions-query.dto.js';
import { FridgeService } from './fridge.service.js';

// Solo para usuarios con rol USER: cada uno ve únicamente su propia nevera
@Resolver(() => FridgeItemResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
export class FridgeResolver {
  constructor(private readonly fridgeService: FridgeService) {}

  @Query(() => [FridgeItemResponse], { description: 'Ingredientes de mi nevera, ordenados por nombre' })
  myFridge(@CurrentUser() user: AuthenticatedUser) {
    return this.fridgeService.list(user.id);
  }

  @Query(() => [FridgeSuggestionResponse], {
    description:
      'Recetas que puedo preparar con mi nevera. Con maxMissing = N también salen las que tienen hasta N ingredientes faltantes.',
  })
  fridgeSuggestions(
    @CurrentUser() user: AuthenticatedUser,
    @Args() query: SuggestionsQueryDto,
  ) {
    return this.fridgeService.suggestions(user.id, query.maxMissing ?? 0);
  }

  @Mutation(() => FridgeItemResponse, { description: 'Agrega un ingrediente a mi nevera' })
  addToFridge(
    @CurrentUser() user: AuthenticatedUser,
    @Args() args: AddFridgeIngredientDto,
  ) {
    return this.fridgeService.add(user.id, args.ingredientId);
  }

  @Mutation(() => Boolean, { description: 'Quita un ingrediente de mi nevera' })
  async removeFromFridge(
    @CurrentUser() user: AuthenticatedUser,
    @Args('ingredientId', { type: () => ID }, ParseUUIDPipe) ingredientId: string,
  ) {
    await this.fridgeService.remove(user.id, ingredientId);
    return true;
  }
}
