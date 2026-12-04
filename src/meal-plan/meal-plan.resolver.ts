import { ForbiddenException, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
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
import { UpdateMealPlanEntryDto } from './dto/update-meal-plan-entry.dto.js';
import { MealPlanService } from './meal-plan.service.js';

// Planes semanales. Cada plan es de un usuario: su dueño lo gestiona y el ADMIN gestiona los de cualquiera.
// "Mi plan actual" y la lista de compras siguen siendo solo para el rol USER.
@Resolver(() => WeeklyPlanResponse)
@UseGuards(JwtAuthGuard, RolesGuard)
export class MealPlanResolver {
  constructor(private readonly mealPlanService: MealPlanService) {}

  @Mutation(() => WeeklyPlanResponse, {
    description:
      'Genera el plan semanal (7 días x 4 comidas) según las metas de macros. Reemplaza el de la semana actual si ya existía. Con userId (solo ADMIN) lo genera para otro usuario.',
  })
  generateMealPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Args('userId', { type: () => ID, nullable: true },
      new ParseUUIDPipe({ optional: true }),
    )
    userId?: string,
  ) {
    const target = userId ?? user.id;
    if (target !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Solo un ADMIN puede generar el plan de otro usuario',
      );
    }
    return this.mealPlanService.generate(target);
  }

  @Query(() => [WeeklyPlanResponse], {
    description:
      'Planes semanales, del más reciente al más antiguo. El USER ve los suyos; el ADMIN ve los de todos (o los de userId).',
  })
  mealPlans(
    @CurrentUser() user: AuthenticatedUser,
    @Args('userId', { type: () => ID, nullable: true },
      new ParseUUIDPipe({ optional: true }),
    )
    userId?: string,
  ) {
    return this.mealPlanService.list(user, userId);
  }

  @Query(() => WeeklyPlanResponse, {
    description: 'Un plan por id (solo su dueño o un ADMIN)',
  })
  mealPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ) {
    return this.mealPlanService.getById(id, user);
  }

  @Mutation(() => WeeklyPlanResponse, {
    description:
      'Cambia la receta de una comida de un plan (solo su dueño o un ADMIN)',
  })
  updateMealPlanEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: UpdateMealPlanEntryDto,
  ) {
    return this.mealPlanService.updateEntry(input, user);
  }

  @Mutation(() => Boolean, {
    description: 'Elimina un plan completo (solo su dueño o un ADMIN)',
  })
  removeMealPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ) {
    return this.mealPlanService.remove(id, user);
  }

  @Query(() => WeeklyPlanResponse, { description: 'Mi plan de la semana actual' })
  @Roles(Role.USER)
  myMealPlan(@CurrentUser() user: AuthenticatedUser) {
    return this.mealPlanService.getCurrentPlan(user.id);
  }

  @Query(() => ShoppingListResponse, {
    description: 'Lista de compras de la semana, con cantidades exactas',
  })
  @Roles(Role.USER)
  myShoppingList(@CurrentUser() user: AuthenticatedUser) {
    return this.mealPlanService.getShoppingList(user.id);
  }
}
