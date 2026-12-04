import { INestApplication } from '@nestjs/common';
import { createTestApp, type TestApp } from './support/test-app.js';

const code = (r: { errors?: any[] }) => r.errors?.[0]?.extensions?.code;

const LOGIN = `mutation($i: LoginInput!) { login(input: $i) { accessToken } }`;
const REGISTER = `mutation($i: RegisterInput!) { register(input: $i) { id email role } }`;

// Pruebas de integración: la app completa (Apollo + guards + TypeORM + PostgreSQL) vía POST /graphql
describe('API GraphQL (e2e)', () => {
  let app: INestApplication;
  let dataSource: TestApp['dataSource'];
  let gql: TestApp['gql'];
  let adminToken: string;
  let userToken: string;
  let otherToken: string;
  let userId: string;

  const signUp = async (email: string) => {
    const created = await gql(REGISTER, { i: { email, password: 'Secreta123' } });
    const login = await gql(LOGIN, { i: { email, password: 'Secreta123' } });
    return { id: created.data.register.id as string, token: login.data.login.accessToken as string };
  };

  beforeAll(async () => {
    ({ app, dataSource, gql } = await createTestApp());
    const seed = await gql(
      'mutation { seed { recipes { created } } }',
      undefined,
      undefined,
      { 'x-seed-key': process.env.SEED_KEY as string },
    );
    expect(seed.errors).toBeUndefined();

    const admin = await gql(LOGIN, {
      i: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    });
    adminToken = admin.data.login.accessToken;
    ({ id: userId, token: userToken } = await signUp('ana@example.com'));
    ({ token: otherToken } = await signUp('luis@example.com'));
  });

  afterAll(async () => {
    await app.close();
  });

  describe('autenticación y errores', () => {
    it('sin token -> UNAUTHENTICATED', async () => {
      expect(code(await gql('{ me { id } }'))).toBe('UNAUTHENTICATED');
    });

    it('credenciales malas -> UNAUTHENTICATED', async () => {
      expect(code(await gql(LOGIN, { i: { email: 'ana@example.com', password: 'mala' } }))).toBe(
        'UNAUTHENTICATED',
      );
    });

    it('datos inválidos -> BAD_USER_INPUT con validationErrors', async () => {
      const r = await gql(REGISTER, { i: { email: 'malo', password: '1' } });
      expect(code(r)).toBe('BAD_USER_INPUT');
      expect(r.errors![0].extensions.validationErrors.length).toBeGreaterThanOrEqual(2);
    });

    it('email repetido -> CONFLICT', async () => {
      expect(code(await gql(REGISTER, { i: { email: 'ana@example.com', password: 'Secreta123' } }))).toBe(
        'CONFLICT',
      );
    });

    it('campo inexistente -> GRAPHQL_VALIDATION_FAILED', async () => {
      expect(code(await gql('{ campoInexistente }', undefined, adminToken))).toBe(
        'GRAPHQL_VALIDATION_FAILED',
      );
    });

    it('logout invalida el token', async () => {
      const { token } = await signUp('temporal@example.com');
      expect((await gql('{ me { id } }', undefined, token)).data.me.id).toBeDefined();
      expect((await gql('mutation { logout }', undefined, token)).data.logout).toBe(true);
      expect(code(await gql('{ me { id } }', undefined, token))).toBe('UNAUTHENTICATED');
    });
  });

  describe('usuarios y roles', () => {
    it('un USER ve la lista de usuarios pero no puede crear (FORBIDDEN)', async () => {
      const list = await gql('{ users { email role } }', undefined, userToken);
      expect(list.data.users.length).toBeGreaterThanOrEqual(3);
      const create = await gql(
        'mutation { createUser(input: { email: "x@example.com", password: "Secreta123" }) { id } }',
        undefined,
        userToken,
      );
      expect(code(create)).toBe('FORBIDDEN');
    });

    it('el ADMIN crea, modifica y elimina usuarios', async () => {
      const created = await gql(
        'mutation { createUser(input: { email: "nuevo@example.com", password: "Secreta123", role: USER }) { id role } }',
        undefined,
        adminToken,
      );
      const id = created.data.createUser.id;
      const updated = await gql(
        'mutation($id: ID!) { updateUser(id: $id, input: { role: ADMIN }) { role } }',
        { id },
        adminToken,
      );
      expect(updated.data.updateUser.role).toBe('ADMIN');
      const removed = await gql('mutation($id: ID!) { deleteUser(id: $id) }', { id }, adminToken);
      expect(removed.data.deleteUser).toBe(true);
    });

    it('la paginación de usuarios respeta limit y offset', async () => {
      const page = await gql('{ users(limit: 2, offset: 1) { id } }', undefined, adminToken);
      expect(page.data.users).toHaveLength(2);
      expect(code(await gql('{ users(limit: 0) { id } }', undefined, adminToken))).toBe('BAD_USER_INPUT');
    });
  });

  describe('catálogo', () => {
    it('lectura para cualquier autenticado; escritura solo ADMIN', async () => {
      expect((await gql('{ categories { id name } }', undefined, userToken)).data.categories.length).toBe(5);
      const denied = await gql('mutation { createCategory(input: { name: "Nueva" }) { id } }', undefined, userToken);
      expect(code(denied)).toBe('FORBIDDEN');
      const ok = await gql('mutation { createCategory(input: { name: "Nueva" }) { id } }', undefined, adminToken);
      expect(ok.data.createCategory.id).toBeDefined();
      const dup = await gql('mutation { createCategory(input: { name: "nueva" }) { id } }', undefined, adminToken);
      expect(code(dup)).toBe('CONFLICT');
    });

    it('las recetas traen sus ingredientes y se pueden paginar', async () => {
      const r = await gql(
        '{ recipes(limit: 5) { id name calories ingredients { name quantity unit } } }',
        undefined,
        userToken,
      );
      expect(r.data.recipes).toHaveLength(5);
      expect(r.data.recipes.every((x: any) => x.ingredients.length > 0)).toBe(true);
    });

    it('el DataLoader agrupa los ingredientes de 20 recetas en UNA consulta SQL', async () => {
      const sql: string[] = [];
      const original = dataSource.logger;
      (dataSource as any).logger = { ...original, logQuery: (q: string) => sql.push(q) };
      try {
        const r = await gql('{ recipes(limit: 20) { name ingredients { name } } }', undefined, userToken);
        expect(r.data.recipes).toHaveLength(20);
      } finally {
        (dataSource as any).logger = original;
      }
      const lineQueries = sql.filter((q) => q.includes('FROM "recipe_ingredients"'));
      expect(lineQueries).toHaveLength(1);
    });

    it('no deja borrar un ingrediente usado en una receta (CONFLICT)', async () => {
      const ing = await gql('{ ingredients(limit: 1) { id } }', undefined, adminToken);
      const used = await gql(
        '{ recipes(limit: 1) { ingredients { ingredientId } } }',
        undefined,
        adminToken,
      );
      const id = used.data.recipes[0].ingredients[0].ingredientId ?? ing.data.ingredients[0].id;
      const r = await gql('mutation($id: ID!) { deleteIngredient(id: $id) }', { id }, adminToken);
      expect(code(r)).toBe('CONFLICT');
    });
  });

  describe('nevera y plan semanal', () => {
    it('la nevera es solo para USER', async () => {
      expect(code(await gql('{ myFridge { name } }', undefined, adminToken))).toBe('FORBIDDEN');
      const ing = await gql('{ ingredients(limit: 1) { id } }', undefined, userToken);
      const id = ing.data.ingredients[0].id;
      const add = await gql('mutation($id: ID!) { addToFridge(ingredientId: $id) { name } }', { id }, userToken);
      expect(add.data.addToFridge.name).toBeDefined();
      expect(
        code(await gql('mutation($id: ID!) { addToFridge(ingredientId: $id) { name } }', { id }, userToken)),
      ).toBe('CONFLICT');
    });

    it('generar el plan exige las 4 metas de macros', async () => {
      expect(code(await gql('mutation { generateMealPlan { id } }', undefined, userToken))).toBe('BAD_USER_INPUT');
    });

    describe('CRUD con dueño', () => {
      let planId: string;
      let recipeIds: string[];

      beforeAll(async () => {
        await gql(
          'mutation { updateMyMacros(input: { dailyCalories: 2200, dailyProtein: 140, dailyCarbs: 250, dailyFat: 70 }) { dailyCalories } }',
          undefined,
          userToken,
        );
        const plan = await gql(
          'mutation { generateMealPlan { id userId days { dayOfWeek meals { mealType recipe { id } } } } }',
          undefined,
          userToken,
        );
        planId = plan.data.generateMealPlan.id;
        expect(plan.data.generateMealPlan.userId).toBe(userId);
        expect(plan.data.generateMealPlan.days).toHaveLength(7);
        recipeIds = (await gql('{ recipes { id } }', undefined, userToken)).data.recipes.map((r: any) => r.id);
      });

      it('el dueño y el ADMIN ven el plan; otro usuario recibe FORBIDDEN', async () => {
        const q = 'query($id: ID!) { mealPlan(id: $id) { id } }';
        expect((await gql(q, { id: planId }, userToken)).data.mealPlan.id).toBe(planId);
        expect((await gql(q, { id: planId }, adminToken)).data.mealPlan.id).toBe(planId);
        expect(code(await gql(q, { id: planId }, otherToken))).toBe('FORBIDDEN');
      });

      it('mealPlans: el USER ve los suyos, el ADMIN ve todos', async () => {
        expect((await gql('{ mealPlans { id } }', undefined, userToken)).data.mealPlans).toHaveLength(1);
        expect((await gql('{ mealPlans { id } }', undefined, otherToken)).data.mealPlans).toHaveLength(0);
        expect((await gql('{ mealPlans { id } }', undefined, adminToken)).data.mealPlans.length).toBeGreaterThanOrEqual(1);
        expect(code(await gql('query($u: ID) { mealPlans(userId: $u) { id } }', { u: userId }, otherToken))).toBe(
          'FORBIDDEN',
        );
      });

      it('updateMealPlanEntry cambia la receta de una comida', async () => {
        const current = await gql(
          'query($id: ID!) { mealPlan(id: $id) { days { dayOfWeek meals { mealType recipe { id } } } } }',
          { id: planId },
          userToken,
        );
        const meal = current.data.mealPlan.days[0].meals[0];
        const newRecipe = recipeIds.find((id) => id !== meal.recipe.id);
        const r = await gql(
          'mutation($i: UpdateMealPlanEntryInput!) { updateMealPlanEntry(input: $i) { days { dayOfWeek meals { mealType recipe { id } } } } }',
          { i: { mealPlanId: planId, dayOfWeek: 1, mealType: meal.mealType, recipeId: newRecipe } },
          userToken,
        );
        const changed = r.data.updateMealPlanEntry.days[0].meals.find((m: any) => m.mealType === meal.mealType);
        expect(changed.recipe.id).toBe(newRecipe);

        const forbidden = await gql(
          'mutation($i: UpdateMealPlanEntryInput!) { updateMealPlanEntry(input: $i) { id } }',
          { i: { mealPlanId: planId, dayOfWeek: 1, mealType: meal.mealType, recipeId: newRecipe } },
          otherToken,
        );
        expect(code(forbidden)).toBe('FORBIDDEN');
        const invalid = await gql(
          'mutation($i: UpdateMealPlanEntryInput!) { updateMealPlanEntry(input: $i) { id } }',
          { i: { mealPlanId: planId, dayOfWeek: 9, mealType: meal.mealType, recipeId: newRecipe } },
          userToken,
        );
        expect(code(invalid)).toBe('BAD_USER_INPUT');
      });

      it('la lista de compras existe para el plan de la semana', async () => {
        const r = await gql('{ myShoppingList { items { name label } } }', undefined, userToken);
        expect(r.data.myShoppingList.items.length).toBeGreaterThan(0);
      });

      it('removeMealPlan: otro usuario no puede, el ADMIN sí', async () => {
        const m = 'mutation($id: ID!) { removeMealPlan(id: $id) }';
        expect(code(await gql(m, { id: planId }, otherToken))).toBe('FORBIDDEN');
        expect((await gql(m, { id: planId }, adminToken)).data.removeMealPlan).toBe(true);
        expect(code(await gql('query($id: ID!) { mealPlan(id: $id) { id } }', { id: planId }, userToken))).toBe(
          'NOT_FOUND',
        );
      });
    });
  });
});
