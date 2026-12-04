import { UseGuards } from '@nestjs/common';
import { Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { Role } from '../users/enums/role.enum.js';
import {
  ShoppingListResponse,
  WeeklyPlanResponse,
} from './dto/meal-plan-response.dto.js';
import { MealPlanService } from './meal-plan.service.js';

// Solo para usuarios con rol USER
@Resolver(() => WeeklyPlanResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
export class MealPlanResolver {
  constructor(private readonly mealPlanService: MealPlanService) {}

  @Mutation(() => WeeklyPlanResponse, {
    description:
      'Genera el plan semanal (7 días x 4 comidas) según mis metas de macros. Reemplaza el plan de la semana actual si ya existía.',
  })
  generateMealPlan(@CurrentUser() user: AuthenticatedUser) {
    return this.mealPlanService.generate(user.id);
  }

  @Query(() => WeeklyPlanResponse, { description: 'Mi plan de la semana actual' })
  myMealPlan(@CurrentUser() user: AuthenticatedUser) {
    return this.mealPlanService.getCurrentPlan(user.id);
  }

  @Query(() => ShoppingListResponse, {
    description: 'Lista de compras de la semana, con cantidades exactas',
  })
  myShoppingList(@CurrentUser() user: AuthenticatedUser) {
    return this.mealPlanService.getShoppingList(user.id);
  }
}
