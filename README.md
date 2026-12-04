# MealMap GraphQL

Migración de **MealMap** (API REST de planificación de comidas, NestJS + TypeORM + PostgreSQL) a una API **GraphQL**, para el taller de Backend NodeJS (Computación en Internet 3).

La lógica de negocio no cambió: los servicios (macros calculados por el servidor, sugerencias de la nevera, generador del plan semanal, lista de compras, JWT, 2FA, revocación de tokens) son los de la versión REST. Lo que se reemplazó fue la capa de entrada: los **controladores REST** son ahora **resolvers GraphQL**, y los DTO pasaron a ser tipos `@ObjectType` / `@InputType` / `@ArgsType` con las mismas validaciones de `class-validator`.

## Índice

- [Qué hace](#qué-hace)
- [Del REST a GraphQL](#del-rest-a-graphql)
- [Stack](#stack)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Estructura](#estructura)
- [API GraphQL](#api-graphql)
- [Autenticación y roles](#autenticación-y-roles)
- [Manejo de errores](#manejo-de-errores)
- [Documentos de entrada](#documentos-de-entrada-inputs)
- [Validaciones](#validaciones)
- [Fragments](#fragments)
- [Cómo revisar las funcionalidades](#cómo-revisar-las-funcionalidades)
- [Pruebas](#pruebas)
- [Despliegue](#despliegue)
- [Alcance, pendientes y dificultades](#alcance-pendientes-y-dificultades)

## Qué hace

1. **¿Qué cocino con lo que tengo?** (Módulo 1 — Nevera). El usuario registra los ingredientes de su nevera y la API le sugiere recetas del catálogo.
2. **¿Qué compro esta semana?** (Módulo 2 — Meal prep). El usuario define sus metas de macros y la API genera un plan de 7 días y la lista de compras con cantidades exactas.

## Del REST a GraphQL

| REST (MealMap original) | GraphQL |
|---|---|
| `POST /auth/register` | `mutation register` |
| `POST /auth/login` | `mutation login` |
| `POST /auth/logout` | `mutation logout` |
| `POST /auth/2fa/enable`, `POST /auth/2fa/verify` | `mutation enableTwoFactor`, `mutation verifyTwoFactor` |
| `GET /users` | `query users` (ahora para cualquier usuario autenticado) |
| `PATCH /users/:id/role` | `mutation updateUser(id, input: { role })` |
| — | **nuevo:** `query me`, `query user`, `mutation createUser`, `mutation deleteUser` (solo ADMIN) |
| `PATCH /users/me/macros` | `mutation updateMyMacros` |
| `GET/POST/PATCH/DELETE /categories` | `categories`, `category`, `createCategory`, `updateCategory`, `deleteCategory` |
| `GET/POST/PATCH/DELETE /ingredients` | `ingredients`, `ingredient`, `createIngredient`, `updateIngredient`, `deleteIngredient` |
| `GET/POST/PATCH/DELETE /recipes` | `recipes`, `recipe`, `createRecipe`, `updateRecipe`, `deleteRecipe` |
| `GET/POST/DELETE /fridge`, `GET /fridge/suggestions` | `myFridge`, `addToFridge`, `removeFromFridge`, `fridgeSuggestions` |
| `POST /meal-plan/generate`, `GET /meal-plan`, `GET /meal-plan/shopping-list` | `generateMealPlan`, `myMealPlan`, `myShoppingList` (y nuevos: `mealPlans`, `mealPlan`, `updateMealPlanEntry`, `removeMealPlan`) |
| `POST /seed` | `mutation seed` (con el header `x-seed-key`) |
| Swagger en `/api` | Apollo Sandbox en `/graphql` + el esquema en [`schema.gql`](schema.gql) |

Lo que se gana con GraphQL en esta app:

- **Una sola petición, varios recursos.** Un cliente puede pedir en una consulta una receta con sus ingredientes, las categorías, su nevera y su plan (ver `Dashboard` en [`docs/consultas.graphql`](docs/consultas.graphql)). En REST eran 4 llamadas.
- **El cliente elige los campos.** En `recipes` no se piden los ingredientes y el servidor no los consulta: el campo `Recipe.ingredients` es un `@ResolveField` que solo se ejecuta cuando el cliente lo incluye.
- **Esquema tipado y autodocumentado**, con descripciones en cada operación y campo.

## Stack

- NestJS 12 + TypeScript estricto
- GraphQL **code-first** con `@nestjs/graphql` 14 y Apollo Server 5 (`@nestjs/apollo`)
- PostgreSQL 16 + TypeORM
- JWT (`@nestjs/jwt` + Passport), contraseñas con bcrypt, 2FA con TOTP (`otplib` + `qrcode`)
- Validación con `class-validator` / `class-transformer`
- Pruebas con Vitest
- CI/CD con GitHub Actions; despliegue en Render

## Puesta en marcha

Requisitos: Node.js 20.19+, 22.13+ o 24.11+ y Docker Desktop (para PostgreSQL).

```bash
# 1. Instalar dependencias
npm install

# 2. Variables de entorno
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env

# 3. Levantar PostgreSQL
docker compose up -d

# 4. Arrancar la API en desarrollo
npm run start:dev
```

- GraphQL: `http://localhost:3000/graphql` (abre Apollo Sandbox en el navegador)
- Health check: `http://localhost:3000/health`

Las tablas se crean solas al arrancar (`synchronize` está activo mientras `NODE_ENV` no sea `production`).

### Cargar los datos iniciales

Con el Sandbox, en **Headers** agrega `x-seed-key: <SEED_KEY de tu .env>` y ejecuta:

```graphql
mutation { seed { categories { created skipped } ingredients { created skipped } recipes { created skipped } admin { created skipped } } }
```

Crea 5 categorías, 77 ingredientes, 81 recetas y el usuario administrador (`ADMIN_EMAIL` / `ADMIN_PASSWORD` del `.env`). Es idempotente. También con `curl`:

```bash
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" -H "x-seed-key: <SEED_KEY>" \
  -d '{"query":"mutation { seed { recipes { created skipped } } }"}'
```

## Variables de entorno

| Variable | Descripción |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a PostgreSQL (puerto por defecto **5442**) |
| `DATABASE_URL` | Opcional. Si existe (Render la entrega) se usa en lugar de las `DB_*` |
| `DB_SSL` | `true` para conectarse con SSL |
| `NODE_ENV` | `development` o `production`. En `production` no hay `synchronize` y se ejecutan las migraciones al arrancar |
| `JWT_SECRET` | Secreto de los tokens. **La app no arranca sin él** |
| `JWT_EXPIRES_IN_SECONDS` | Duración del token (por defecto 3600) |
| `SEED_KEY` | Llave del header `x-seed-key` para la mutation `seed`. Si no existe, el seed queda deshabilitado |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenciales del administrador que crea el seed |

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run start:dev` | Arranca la API y recarga al guardar (regenera `schema.gql`) |
| `npm run build` | Compila a `dist/` |
| `npm test` | Pruebas unitarias (usan mocks, no requieren base de datos) |
| `npm run lint` | Linter (oxlint) |
| `npm run migration:run` | Ejecuta las migraciones pendientes |

## Estructura

```
src/
├── auth/         Resolver de auth (register, login, logout, 2FA), guards, estrategia JWT
├── users/        Entidad, servicio y resolver de usuarios (incluye la gestión por el ADMIN)
├── categories/   CRUD de categorías
├── ingredients/  CRUD de ingredientes (recalcula las recetas al editar sus macros)
├── recipes/      CRUD de recetas y cálculo de macros por porción
├── fridge/       Nevera del usuario y sugerencias
├── meal-plan/    Plan semanal y lista de compras
├── seed/         Mutation seed y sus datos
├── common/graphql/  Contexto, formato de errores y utilidades de GraphQL
├── graphql.config.ts  Configuración de Apollo / GraphQL
├── database/ migrations/ common/  Base de datos (sin cambios respecto a la versión REST)
└── main.ts
docs/consultas.graphql   Colección de consultas con fragments para revisar todo
docs/DESPLIEGUE.md       Guía de despliegue en Render
schema.gql               Esquema GraphQL generado
```

## API GraphQL

Un único endpoint: `POST /graphql`. Todas las operaciones están documentadas con ejemplos en [`docs/consultas.graphql`](docs/consultas.graphql) y con descripciones en el propio esquema ([`schema.gql`](schema.gql)).

Acceso: **Público** = sin token · **Token** = cualquier usuario autenticado · **ADMIN** / **USER** = ese rol.

### Autenticación

| Operación | Acceso | Descripción |
|---|---|---|
| `register(input: { email, password })` | Público | Crea un usuario `USER` (contraseña de 8 a 72 caracteres) |
| `login(input: { email, password, totpCode? })` | Público | Devuelve `{ accessToken }`. Con 2FA activo exige `totpCode` |
| `logout` | Token | Invalida el token actual |
| `enableTwoFactor` | Token | Genera el QR y la clave del 2FA (todavía no lo activa) |
| `verifyTwoFactor(input: { code })` | Token | Confirma el código y activa el 2FA |

### Usuarios

| Operación | Acceso | Descripción |
|---|---|---|
| `me` | Token | El usuario autenticado |
| `users(limit?, offset?)` | Token | Lista de usuarios (`id`, `email`, `role`, `twoFAEnabled`, `createdAt`; nunca la contraseña) |
| `user(id)` | Token | Un usuario |
| `createUser(input: { email, password, role? })` | ADMIN | Crea un usuario con cualquier rol |
| `updateUser(id, input: { email?, password?, role? })` | ADMIN | Modifica un usuario. No puede cambiar su propio rol |
| `deleteUser(id)` | ADMIN | Elimina un usuario (y su nevera y planes). No puede eliminarse a sí mismo |
| `updateMyMacros(input)` | Token | Metas diarias de calorías, proteína, carbohidratos y grasas |

### Catálogo (Módulo 1 de gestión: lectura para todos, escritura solo ADMIN)

| Operación | Acceso |
|---|---|
| `categories`, `category(id)` | Token |
| `createCategory`, `updateCategory(id)`, `deleteCategory(id)` | ADMIN |
| `ingredients(search?, limit?, offset?)`, `ingredient(id)` | Token |
| `createIngredient`, `updateIngredient(id)`, `deleteIngredient(id)` | ADMIN |
| `recipes(categoryId?, search?, maxPrepTime?, maxCalories?, minProtein?, limit?, offset?)`, `recipe(id)` | Token |
| `createRecipe`, `updateRecipe(id)`, `deleteRecipe(id)` | ADMIN |

Reglas del catálogo (las mismas de la versión REST):

- Los nombres son únicos sin distinguir mayúsculas (`CONFLICT` si se repiten) y se guardan sin espacios al inicio ni al final.
- **Los macros de las recetas los calcula el servidor** (por porción, a partir de los ingredientes); no existen en `CreateRecipeInput`. Se recalculan al cambiar los ingredientes o las porciones, y al editar los macros o `gramsPerUnit` de un ingrediente.
- Una línea en `UNIT` exige que el ingrediente tenga `gramsPerUnit`.
- No se puede borrar una categoría con recetas, un ingrediente usado en una receta ni una receta que está en un plan (`CONFLICT`).

### Nevera — Módulo 1 (solo rol USER)

| Operación | Descripción |
|---|---|
| `myFridge` | Ingredientes de mi nevera |
| `addToFridge(ingredientId)` | Agrega un ingrediente (`CONFLICT` si ya está, `NOT_FOUND` si no existe) |
| `removeFromFridge(ingredientId)` | Quita un ingrediente |
| `fridgeSuggestions(maxMissing: 0..5)` | Recetas que puedo preparar; con `maxMissing = N` también las que tienen hasta N faltantes, con `missingIngredients` y `canPrepare` |

### Plan semanal — Módulo 2 (CRUD con dueño; el ADMIN gestiona los de cualquiera)

| Operación | Acceso | Descripción |
|---|---|---|
| `updateMyMacros` | Token | Configurar las 4 metas (necesarias para generar el plan) |
| `generateMealPlan(userId?)` | Token | Genera el plan de 7 días × 4 comidas; reemplaza el de la semana actual. `userId` (otro usuario) solo para ADMIN |
| `mealPlans(userId?)` | Token | Lista de planes, del más reciente al más antiguo. El USER ve los suyos; el ADMIN ve todos o los de `userId` |
| `mealPlan(id)` | Dueño o ADMIN | Un plan con sus días, comidas y totales de macros (`FORBIDDEN` si es de otro usuario) |
| `updateMealPlanEntry(input)` | Dueño o ADMIN | Cambia la receta de una comida: `{ mealPlanId, dayOfWeek, mealType, recipeId }` |
| `removeMealPlan(id)` | Dueño o ADMIN | Elimina el plan completo |
| `myMealPlan` | USER | Plan de la semana actual |
| `myShoppingList` | USER | Lista de compras con cantidades exactas y un `label` listo para mostrar |

### Seed

`seed` — carga los datos iniciales. Exige el header `x-seed-key`.

## Autenticación y roles

Las operaciones protegidas esperan el header `Authorization: Bearer <accessToken>` (el token sale de `login`). En el Sandbox va en el panel **Headers**.

- **Contraseñas:** hash de bcrypt, nunca en texto plano ni en las respuestas.
- **Login:** el mismo error ("Credenciales inválidas") si falla el email o la contraseña.
- **Logout:** cada token lleva un `jti`; al cerrar sesión se guarda en `revoked_tokens` y deja de valer.
- **2FA (TOTP):** `enableTwoFactor` devuelve el QR pero no activa nada; solo `verifyTwoFactor` con un código correcto lo activa, y desde entonces el login exige `totpCode`.
- **El rol se lee del token:** un cambio de rol aplica desde el siguiente login.
- **Autorización por operación:** `JwtAuthGuard` + `RolesGuard` con el decorador `@Roles(...)` en cada resolver. Los guards leen el request desde el contexto de GraphQL (`src/common/graphql/gql-request.ts`).

| Rol | Qué puede hacer |
|---|---|
| `ADMIN` (superadmin) | Crear, modificar y eliminar usuarios; asignar roles; gestionar el catálogo |
| `USER` (regular) | Ver usuarios y catálogo; usar su nevera, sus metas, su plan y su lista de compras |

> Equivalencia con el enunciado del taller: *superadmin* = `ADMIN`, *usuario regular* = `USER`. El registro público siempre crea `USER`; el primer `ADMIN` sale del seed.

## Manejo de errores

Todos los errores salen en el formato estándar de GraphQL, con un `code` estable y el `status` HTTP equivalente en `extensions`:

```json
{
  "errors": [{
    "message": "El email ya está registrado",
    "path": ["register"],
    "extensions": { "code": "CONFLICT", "status": 409 }
  }],
  "data": null
}
```

| `extensions.code` | `status` | Cuándo |
|---|---|---|
| `BAD_USER_INPUT` | 400 | Datos inválidos (con `validationErrors`), regla de negocio incumplida |
| `UNAUTHENTICATED` | 401 | Falta el token, expiró, la sesión fue cerrada o las credenciales son incorrectas |
| `FORBIDDEN` | 403 | El rol no puede ejecutar la operación |
| `NOT_FOUND` | 404 | El recurso no existe |
| `CONFLICT` | 409 | Nombre/email repetido, o borrado de algo que está en uso |
| `GRAPHQL_VALIDATION_FAILED` | 400 | La consulta no cumple el esquema (campo inexistente, tipo incorrecto) o supera la profundidad máxima (8 niveles) |
| `INTERNAL_SERVER_ERROR` | 500 | Error inesperado |

Cuando falla la validación de los datos de entrada, `validationErrors` lista cada problema:

```json
{ "message": "Los datos enviados no son válidos",
  "extensions": { "code": "BAD_USER_INPUT", "status": 400,
                  "validationErrors": ["email must be an email", "password must be longer than or equal to 8 characters"] } }
```

El formato lo arma `src/common/graphql/graphql-error.ts` (con pruebas unitarias).

## Documentos de entrada (inputs)

Cada mutation recibe un documento `input` (o argumentos simples). Estos son los tipos, con sus reglas (las mismas descripciones están en [`schema.gql`](schema.gql)):

| Input | Campos | Reglas |
|---|---|---|
| `RegisterInput` | `email!`, `password!` | email válido; contraseña de 8 a 72 caracteres |
| `LoginInput` | `email!`, `password!`, `totpCode` | `totpCode` de 6 dígitos solo si el usuario tiene 2FA |
| `Verify2faInput` | `code!` | 6 dígitos |
| `CreateUserInput` | `email!`, `password!`, `role` (`USER` por defecto) | solo ADMIN |
| `UpdateUserInput` | `email`, `password`, `role` | todos opcionales; solo ADMIN |
| `UpdateMacrosInput` | `dailyCalories`, `dailyProtein`, `dailyCarbs`, `dailyFat` | calorías 500–10000, proteína 0–1000, carbohidratos 0–1500, grasas 0–500 |
| `CreateCategoryInput` / `UpdateCategoryInput` | `name` | 2–60 caracteres, único |
| `CreateIngredientInput` / `UpdateIngredientInput` | `name`, `caloriesPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `gramsPerUnit?` | nombre 2–80, macros 0–900 con máx. 2 decimales |
| `CreateRecipeInput` / `UpdateRecipeInput` | `name`, `description?`, `categoryId`, `prepTimeMinutes`, `servingSize`, `ingredients: [RecipeIngredientInput!]` | nombre 2–120, tiempo 1–600, porciones 1–50, mínimo un ingrediente sin repetir |
| `RecipeIngredientInput` | `ingredientId!`, `quantity!`, `unit!` (`GRAM`, `ML`, `UNIT`...) | cantidad máx. 2 decimales |
| `UpdateMealPlanEntryInput` | `mealPlanId!`, `dayOfWeek!` (1–7), `mealType!`, `recipeId!` | UUID válidos; la comida debe existir en el plan |

Ejemplo de petición y respuesta (`updateMealPlanEntry`):

```graphql
mutation {
  updateMealPlanEntry(input: {
    mealPlanId: "…uuid del plan…", dayOfWeek: 2, mealType: LUNCH, recipeId: "…uuid de la receta…"
  }) { id userId weekStartDate days { dayOfWeek meals { mealType recipe { name calories } } } }
}
```

```json
{ "data": { "updateMealPlanEntry": { "id": "…", "userId": "…", "weekStartDate": "2026-11-30",
    "days": [ { "dayOfWeek": 1, "meals": [ { "mealType": "BREAKFAST", "recipe": { "name": "Avena con frutas", "calories": 410 } } ] } ] } } }
```

## Validaciones

- **Tipos:** el esquema GraphQL rechaza campos inexistentes, tipos incorrectos y obligatorios faltantes antes de llegar al código.
- **Reglas de negocio:** `ValidationPipe` global con `class-validator` sobre cada `input` (largos, rangos, UUID, enums, máximo 2 decimales, líneas de receta sin ingredientes repetidos...).
- **`null` en actualizaciones parciales:** `campo: null` en un campo obligatorio se rechaza con `BAD_USER_INPUT` (solo `description` y `gramsPerUnit` admiten `null`).
- **IDs:** `ParseUUIDPipe` en todos los argumentos `id`.
- **Profundidad máxima:** una regla de validación (`src/common/graphql/depth-limit.ts`) rechaza operaciones de más de 8 niveles antes de ejecutarlas; cuenta los fragments y no afecta a la introspección.
- **Propiedad de los datos:** un plan solo lo ve y modifica su dueño; el ADMIN puede con los de cualquiera (`FORBIDDEN` para otro usuario).

## Fragments

[`docs/consultas.graphql`](docs/consultas.graphql) usa fragments para no repetir campos y para componer vistas:

- `UserFields`, `CategoryFields`, `IngredientFields`: campos básicos de cada tipo, usados en todas las consultas y mutations.
- `RecipeCard` (listados, sin ingredientes) y `RecipeDetail` (`...RecipeCard` + descripción + ingredientes): la misma forma en `recipes`, `recipe`, `createRecipe` y `updateRecipe`.
- `MacroFields` anidado dentro de `RecipeCard`, y `PlanDayFields` compartido por `generateMealPlan`, `myMealPlan` y `Dashboard`.

## Cómo revisar las funcionalidades

El archivo [`docs/consultas.graphql`](docs/consultas.graphql) contiene **41 operaciones con nombre y 7 fragments** que cubren todo lo anterior, ordenadas en el flujo 0 Seed → 1 Auth → 2 Usuarios → 3 Catálogo → 4 Nevera → 5 Plan. Instrucciones dentro del propio archivo:

1. `npm run start:dev` y abrir `http://localhost:3000/graphql`.
2. Pegar el archivo completo en el panel de operaciones del Sandbox y elegir la operación a ejecutar.
3. Poner `Authorization: Bearer <accessToken>` en **Headers** (token de `Login`).

Flujo mínimo: `Seed` → `Login` como admin → `CreateUser` → `Login` como ese usuario → `UpdateMyMacros` → `GenerateMealPlan` → `MyShoppingList`.

El archivo se validó contra el esquema generado (0 errores).

## Pruebas

`npm test` ejecuta las pruebas unitarias con Vitest (mocks, sin base de datos): servicios de auth, 2FA, usuarios (incluida la gestión por el ADMIN), categorías, ingredientes, recetas, nevera y planes (incluido el CRUD con dueño/ADMIN); la regla de profundidad; `RolesGuard` con contexto HTTP y GraphQL; el formato de errores; y la lógica pura (macros, sugerencias, generador del plan, lista de compras).

**Recorrido de humo contra la API real** (`scripts/smoke.mjs`, ~50 comprobaciones: seed, auth, roles, CRUD, recálculo de macros, nevera, plan, 2FA, logout y los códigos de error). Con la API y PostgreSQL arriba:

```bash
node scripts/smoke.mjs http://localhost:3000/graphql
```

**Pruebas de integración** (`npm run test:e2e`, Vitest + Supertest): levantan la app completa contra una base `mealmap_test` (se crea sola; no toca la de desarrollo) y ejecutan 20 casos por `POST /graphql`: autenticación y errores, roles, CRUD de usuarios, catálogo, nevera, CRUD de planes con dueño/ADMIN, paginación y que el DataLoader haga una sola consulta SQL. Necesitan PostgreSQL arriba (`docker compose up -d`); GitHub Actions las corre en cada push con un servicio de Postgres.

> La colección de Postman y las pruebas Supertest de la versión REST se eliminaron porque probaban rutas HTTP que ya no existen; las de integración se reescribieron para GraphQL.

## Despliegue

El pipeline de GitHub Actions (`.github/workflows/ci-cd.yml`) corre lint, build y pruebas en cada push, y en `main` llama al deploy hook de Render. [`render.yaml`](render.yaml) define la base de datos y el servicio. Paso a paso en [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md). Tras el primer despliegue, ejecutar la mutation `seed` una vez con la `SEED_KEY` del servicio.

**API desplegada en Render:** https://mealmap-graphql-api-gi2f.onrender.com

- GraphQL (Apollo Sandbox): https://mealmap-graphql-api-gi2f.onrender.com/graphql
- Health check: https://mealmap-graphql-api-gi2f.onrender.com/health
- Repositorio: https://github.com/ndelgadoar/MealMapGraphQL

**Usuario superadmin para revisar (rol `ADMIN`):** `admin@mealmap.com` / `Admin12345!`. Para probar el rol de usuario regular, crear una cuenta con la mutation `register`.

> Es el plan gratuito de Render: si lleva un rato sin uso, la primera petición puede tardar cerca de un minuto en responder. Los datos iniciales (categorías, ingredientes, recetas y el usuario administrador) ya están cargados.

## Alcance, pendientes y dificultades

- **Entidad principal y módulo 2:** MealMap no tiene "proyectos" ni "comentarios". Se tomó como entidad principal el **catálogo de recetas** (CRUD con permisos por rol), vinculado a categorías e ingredientes; y como segundo módulo la **nevera** y el **plan semanal**, que es el registro propio de cada usuario (CRUD con dueño; el ADMIN gestiona los de cualquiera). No hay reacciones.
- **Un solo nivel de roles:** el enunciado habla de superadmin y usuario regular; se mapearon a `ADMIN` y `USER`.
- **N+1 en `Recipe.ingredients`:** resuelto con DataLoader (una sola consulta para todas las recetas de un listado; hay una prueba que lo verifica).
- **Paginación opcional:** `recipes`, `ingredients` y `users` aceptan `limit` (1 a 200) y `offset`; sin ellos devuelven todo, como la versión REST. Las demás listas (categorías, nevera, planes) son pequeñas y no se paginan.
- **Dificultad con las versiones:** `@nestjs/graphql` 14 exige NestJS 12; con NestJS 11 había que usar la 13.
- **Dificultad con los guards:** `AuthGuard('jwt')`, `RolesGuard` y `@CurrentUser()` leían el request con `switchToHttp()`, que en GraphQL no existe; se centralizó en `getRequest()` para soportar ambos contextos.

## Mejoras pendientes heredadas de MealMap

- Limpieza periódica de `revoked_tokens` (los tokens vencidos ya no hacen falta).
- Cifrar `twoFASecret` en la base.
