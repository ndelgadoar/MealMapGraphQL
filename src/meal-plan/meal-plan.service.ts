import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { RecipeIngredient } from '../recipes/entities/recipe-ingredient.entity.js';
import { Recipe } from '../recipes/entities/recipe.entity.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { Role } from '../users/enums/role.enum.js';
import { UsersService } from '../users/users.service.js';
import {
  ShoppingListResponse,
  WeeklyPlanResponse,
} from './dto/meal-plan-response.dto.js';
import { MealPlanEntry } from './entities/meal-plan-entry.entity.js';
import { UpdateMealPlanEntryDto } from './dto/update-meal-plan-entry.dto.js';
import { MealPlan } from './entities/meal-plan.entity.js';
import { MealType } from './enums/meal-type.enum.js';
import { generateWeeklyPlan, MacroGoals } from './meal-plan-generator.js';
import { buildShoppingList, ShoppingLine } from './shopping-list.js';
import { currentWeekStart } from './week.util.js';

const round1 = (n: number) => Math.round(n * 10) / 10;
// Orden en que se muestran las comidas de un día (orden de declaración del enum)
const MEAL_ORDER = Object.values(MealType);

@Injectable()
export class MealPlanService {
  constructor(
    @InjectRepository(MealPlan) private readonly plans: Repository<MealPlan>,
    @InjectRepository(MealPlanEntry)
    private readonly entries: Repository<MealPlanEntry>,
    @InjectRepository(Recipe) private readonly recipes: Repository<Recipe>,
    @InjectRepository(RecipeIngredient)
    private readonly recipeIngredients: Repository<RecipeIngredient>,
    private readonly usersService: UsersService,
  ) {}

  // Genera el plan de la semana actual. Si ya había uno, lo reemplaza.
  async generate(userId: string): Promise<WeeklyPlanResponse> {
    const goals = await this.getGoals(userId);

    const recipes = await this.recipes.find({ relations: { category: true } });
    if (recipes.length === 0) {
      throw new BadRequestException(
        'No hay recetas en el catálogo para armar el plan',
      );
    }

    const meals = generateWeeklyPlan(
      recipes.map((recipe) => ({
        id: recipe.id,
        name: recipe.name,
        category: recipe.category.name,
        calories: recipe.calories,
        protein: recipe.protein,
        carbs: recipe.carbs,
        fat: recipe.fat,
      })),
      goals,
    );

    const weekStartDate = currentWeekStart();
    await this.plans.manager.transaction(async (manager) => {
      // Al borrar el plan viejo se borran sus entradas (ON DELETE CASCADE)
      await manager.delete(MealPlan, { userId, weekStartDate });
      const plan = await manager.save(
        manager.create(MealPlan, { userId, weekStartDate }),
      );
      await manager.save(
        meals.map((meal) =>
          manager.create(MealPlanEntry, { mealPlanId: plan.id, ...meal }),
        ),
      );
    });

    return this.getCurrentPlan(userId);
  }

  // Lista de compras de la semana: lo que aporta cada comida del plan (1 porción de cada receta),
  // sumado por ingrediente
  async getShoppingList(userId: string): Promise<ShoppingListResponse> {
    const plan = await this.findCurrentPlan(userId);

    const entries = await this.entries.find({
      where: { mealPlanId: plan.id },
      relations: { recipe: true },
    });
    const recipeIds = [...new Set(entries.map((entry) => entry.recipeId))];
    const recipeIngredients = await this.recipeIngredients.find({
      where: { recipeId: In(recipeIds) },
      relations: { ingredient: true },
    });

    const lines: ShoppingLine[] = entries.flatMap((entry) =>
      recipeIngredients
        .filter((ri) => ri.recipeId === entry.recipeId)
        .map((ri) => ({
          ingredientId: ri.ingredientId,
          name: ri.ingredient.name,
          unit: ri.unit,
          // La cantidad de la receta es para todas sus porciones; el plan usa una
          quantityPerServing: ri.quantity / entry.recipe.servingSize,
        })),
    );

    return {
      weekStartDate: plan.weekStartDate,
      items: buildShoppingList(lines),
    };
  }

  // Plan de la semana actual, agrupado por día y con los totales de macros de cada día
  async getCurrentPlan(userId: string): Promise<WeeklyPlanResponse> {
    return this.buildView(await this.findCurrentPlan(userId));
  }

  // Un plan por id: solo su dueño o un ADMIN
  async getById(id: string, actor: AuthenticatedUser): Promise<WeeklyPlanResponse> {
    return this.buildView(await this.findAccessible(id, actor));
  }

  // Lista de planes: el USER ve los suyos; el ADMIN ve los de todos o los de un usuario
  async list(
    actor: AuthenticatedUser,
    userId?: string,
  ): Promise<WeeklyPlanResponse[]> {
    if (actor.role !== Role.ADMIN && userId && userId !== actor.id) {
      throw new ForbiddenException('No puedes ver los planes de otro usuario');
    }
    const ownerId = actor.role === Role.ADMIN ? userId : actor.id;
    const found = await this.plans.find({
      where: ownerId ? { userId: ownerId } : {},
      order: { weekStartDate: 'DESC' },
    });
    return Promise.all(found.map((plan) => this.buildView(plan)));
  }

  // Cambia la receta de una comida del plan (el día y el tipo de comida ya deben existir)
  async updateEntry(
    input: UpdateMealPlanEntryDto,
    actor: AuthenticatedUser,
  ): Promise<WeeklyPlanResponse> {
    const plan = await this.findAccessible(input.mealPlanId, actor);

    const recipe = await this.recipes.findOneBy({ id: input.recipeId });
    if (!recipe) throw new NotFoundException('La receta no existe');

    const entry = await this.entries.findOneBy({
      mealPlanId: plan.id,
      dayOfWeek: input.dayOfWeek,
      mealType: input.mealType,
    });
    if (!entry) {
      throw new NotFoundException('Esa comida no existe en el plan');
    }

    await this.entries.update({ id: entry.id }, { recipeId: recipe.id });
    return this.buildView(plan);
  }

  // Elimina el plan completo (sus comidas se borran en cascada)
  async remove(id: string, actor: AuthenticatedUser): Promise<boolean> {
    const plan = await this.findAccessible(id, actor);
    await this.plans.delete({ id: plan.id });
    return true;
  }

  // Busca el plan y verifica que el actor sea su dueño o ADMIN
  private async findAccessible(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<MealPlan> {
    const plan = await this.plans.findOneBy({ id });
    if (!plan) throw new NotFoundException('El plan no existe');
    if (plan.userId !== actor.id && actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Este plan pertenece a otro usuario');
    }
    return plan;
  }

  private async buildView(plan: MealPlan): Promise<WeeklyPlanResponse> {
    const entries = await this.entries.find({
      where: { mealPlanId: plan.id },
      relations: { recipe: true },
    });

    const days = Array.from({ length: 7 }, (_, index) => {
      const dayOfWeek = index + 1;
      const meals = entries
        .filter((entry) => entry.dayOfWeek === dayOfWeek)
        .sort(
          (a, b) =>
            MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType),
        )
        .map((entry) => ({
          mealType: entry.mealType,
          recipe: {
            id: entry.recipe.id,
            name: entry.recipe.name,
            prepTimeMinutes: entry.recipe.prepTimeMinutes,
            calories: entry.recipe.calories,
            protein: entry.recipe.protein,
            carbs: entry.recipe.carbs,
            fat: entry.recipe.fat,
          },
        }));

      const sum = (macro: keyof MacroGoals) =>
        round1(meals.reduce((total, meal) => total + meal.recipe[macro], 0));
      return {
        dayOfWeek,
        meals,
        totals: {
          calories: sum('calories'),
          protein: sum('protein'),
          carbs: sum('carbs'),
          fat: sum('fat'),
        },
      };
    });

    return {
      id: plan.id,
      userId: plan.userId,
      weekStartDate: plan.weekStartDate,
      days,
    };
  }

  private async findCurrentPlan(userId: string): Promise<MealPlan> {
    const plan = await this.plans.findOneBy({
      userId,
      weekStartDate: currentWeekStart(),
    });
    if (!plan) {
      throw new NotFoundException(
        'No tienes un plan para esta semana. Genera uno con la mutation generateMealPlan',
      );
    }
    return plan;
  }

  // Metas diarias del usuario; si falta alguna no se puede armar el plan
  private async getGoals(userId: string): Promise<MacroGoals> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const { dailyCalories, dailyProtein, dailyCarbs, dailyFat } = user;
    if (
      dailyCalories == null ||
      dailyProtein == null ||
      dailyCarbs == null ||
      dailyFat == null
    ) {
      throw new BadRequestException(
        'Configura tus metas de calorías, proteína, carbohidratos y grasas con la mutation updateMyMacros antes de generar el plan',
      );
    }
    return {
      calories: dailyCalories,
      protein: dailyProtein,
      carbs: dailyCarbs,
      fat: dailyFat,
    };
  }
}
