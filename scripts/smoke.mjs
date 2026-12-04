// Recorrido de humo contra una API ya levantada y con la base vacía o con el seed.
// Uso: node scripts/smoke.mjs [url]      (por defecto http://localhost:3000/graphql)
// Variables opcionales: SEED_KEY, ADMIN_EMAIL, ADMIN_PASSWORD (por defecto los de .env.example)
const URL = process.argv[2] ?? 'http://localhost:3000/graphql';
const SEED_KEY = process.env.SEED_KEY ?? 'cambia-esta-llave-del-seed';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@mealmap.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin12345!';
let fails = 0;
async function gql(query, variables, headers = {}) {
  const r = await fetch(URL, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ query, variables }) });
  return r.json();
}
const auth = (t) => ({ authorization: `Bearer ${t}` });
function check(name, cond, extra) { if (!cond) fails++; console.log(cond ? 'OK  ' : 'FAIL', name, cond ? '' : JSON.stringify(extra)); }
const code = (r) => r.errors?.[0]?.extensions?.code;

const FR = `fragment RecipeCard on Recipe { id name prepTimeMinutes servingSize calories protein carbs fat category { id name } }
fragment RecipeDetail on Recipe { ...RecipeCard description ingredients { ingredientId name quantity unit } }`;

let r = await gql('mutation{seed{recipes{created skipped}}}');
check('seed sin llave -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql('mutation{seed{categories{created skipped} ingredients{created skipped} recipes{created skipped} admin{created skipped}}}', {}, { 'x-seed-key': SEED_KEY });
check('seed con llave', r.data?.seed?.recipes?.created >= 0 && !r.errors, r);
console.log('   seed:', JSON.stringify(r.data?.seed));

r = await gql('{me{id}}');
check('sin token -> UNAUTHENTICATED', code(r) === 'UNAUTHENTICATED', r);
r = await gql('mutation($i:LoginInput!){login(input:$i){accessToken}}', { i: { email: ADMIN_EMAIL, password: 'mala' } });
check('login incorrecto -> UNAUTHENTICATED', code(r) === 'UNAUTHENTICATED', r);
r = await gql('mutation($i:LoginInput!){login(input:$i){accessToken}}', { i: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
const admin = r.data?.login?.accessToken; check('login admin', !!admin, r);

const email = `ana${Date.now()}@example.com`;
r = await gql('mutation($i:RegisterInput!){register(input:$i){id email role}}', { i: { email: 'malo', password: '123' } });
check('register inválido -> BAD_USER_INPUT + validationErrors', code(r) === 'BAD_USER_INPUT' && r.errors[0].extensions.validationErrors?.length >= 2, r);
r = await gql('mutation($i:RegisterInput!){register(input:$i){id email role}}', { i: { email, password: 'Secreta123' } });
check('register -> USER', r.data?.register?.role === 'USER', r);
const userId = r.data?.register?.id;
r = await gql('mutation($i:RegisterInput!){register(input:$i){id}}', { i: { email, password: 'Secreta123' } });
check('register repetido -> CONFLICT', code(r) === 'CONFLICT', r);
r = await gql('mutation($i:LoginInput!){login(input:$i){accessToken}}', { i: { email, password: 'Secreta123' } });
const user = r.data?.login?.accessToken; check('login usuario', !!user, r);

r = await gql('{me{email role} users{id email}}', {}, auth(user));
check('me + users (USER)', r.data?.me?.role === 'USER' && r.data.users.length >= 2, r);
r = await gql('mutation{createUser(input:{email:"x@example.com",password:"Secreta123"}){id}}', {}, auth(user));
check('createUser como USER -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql('mutation($i:CreateUserInput!){createUser(input:$i){id email role}}', { i: { email: `n${Date.now()}@example.com`, password: 'Secreta123', role: 'USER' } }, auth(admin));
check('createUser como ADMIN', !!r.data?.createUser?.id, r);
const newId = r.data?.createUser?.id;
r = await gql('mutation($id:ID!){updateUser(id:$id,input:{role:ADMIN}){role}}', { id: newId }, auth(admin));
check('updateUser rol', r.data?.updateUser?.role === 'ADMIN', r);
r = await gql('mutation($id:ID!){updateUser(id:$id,input:{email:null}){id}}', { id: newId }, auth(admin));
check('updateUser email:null -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);
r = await gql('mutation($id:ID!){deleteUser(id:$id)}', { id: newId }, auth(admin));
check('deleteUser', r.data?.deleteUser === true, r);
r = await gql('mutation($id:ID!){deleteUser(id:$id)}', { id: newId }, auth(admin));
check('deleteUser inexistente -> NOT_FOUND', code(r) === 'NOT_FOUND', r);
r = await gql('{user(id:"no-uuid"){id}}', {}, auth(user));
check('id no UUID -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);

r = await gql('fragment RecipeCard on Recipe { id name calories category { name } }{categories{id name} recipes(maxPrepTime:30){...RecipeCard}}', {}, auth(user));
check('categories + recipes con fragment', r.data?.categories?.length > 0 && r.data?.recipes?.length > 0, r);
const recipeId = r.data?.recipes?.[0]?.id;
r = await gql(FR + 'query($id:ID!){recipe(id:$id){...RecipeDetail}}', { id: recipeId }, auth(user));
check('recipe detalle con ingredientes', r.data?.recipe?.ingredients?.length > 0, r);
r = await gql('{recipes(search:"pollo"){id name ingredients{name quantity unit}}}', {}, auth(user));
check('ResolveField ingredients en listado', r.data?.recipes?.[0]?.ingredients?.length > 0, r);
r = await gql('mutation{createCategory(input:{name:"Prueba"}){id}}', {}, auth(user));
check('createCategory como USER -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
const cname = 'Cat ' + Date.now();
r = await gql('mutation($n:String!){createCategory(input:{name:$n}){id name}}', { n: cname }, auth(admin));
check('createCategory ADMIN', !!r.data?.createCategory?.id, r);
const cid = r.data?.createCategory?.id;
r = await gql('mutation($n:String!){createCategory(input:{name:$n}){id}}', { n: cname.toUpperCase() }, auth(admin));
check('categoría repetida (mayúsculas) -> CONFLICT', code(r) === 'CONFLICT', r);
r = await gql('mutation($id:ID!){updateCategory(id:$id,input:{name:"X"}){id}}', { id: cid }, auth(admin));
check('updateCategory nombre corto -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);

// ingrediente + receta + recálculo
const iname = 'Ing ' + Date.now();
r = await gql('mutation($n:String!){createIngredient(input:{name:$n,caloriesPer100g:100,proteinPer100g:10,carbsPer100g:10,fatPer100g:1}){id}}', { n: iname }, auth(admin));
const ing = r.data?.createIngredient?.id; check('createIngredient', !!ing, r);
r = await gql(FR + 'mutation($i:CreateRecipeInput!){createRecipe(input:$i){...RecipeDetail}}', { i: { name: 'Rec ' + Date.now(), prepTimeMinutes: 10, servingSize: 2, categoryId: cid, ingredients: [{ ingredientId: ing, quantity: 200, unit: GRAMS_ENUM() }] } }, auth(admin));
function GRAMS_ENUM() { return 'GRAMS'; }
check('createRecipe: macros calculados (100 kcal/porción... 200g*100/100/2)', r.data?.createRecipe?.calories === 100, r);
const rid = r.data?.createRecipe?.id;
r = await gql('mutation($id:ID!){updateIngredient(id:$id,input:{caloriesPer100g:200}){id}}', { id: ing }, auth(admin));
r = await gql('query($id:ID!){recipe(id:$id){calories}}', { id: rid }, auth(admin));
check('editar ingrediente recalcula receta (200)', r.data?.recipe?.calories === 200, r);
r = await gql('mutation($id:ID!){deleteIngredient(id:$id)}', { id: ing }, auth(admin));
check('deleteIngredient en uso -> CONFLICT', code(r) === 'CONFLICT', r);
r = await gql('mutation($id:ID!){deleteRecipe(id:$id)}', { id: rid }, auth(admin));
check('deleteRecipe', r.data?.deleteRecipe === true, r);
r = await gql('mutation($id:ID!){deleteIngredient(id:$id) }', { id: ing }, auth(admin));
check('deleteIngredient libre', r.data?.deleteIngredient === true, r);

// nevera y plan
r = await gql('{myFridge{name}}', {}, auth(admin));
check('myFridge como ADMIN -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql('{ingredients(search:"pollo"){id name}}', {}, auth(user));
const ids = r.data?.ingredients?.map((i) => i.id) ?? [];
for (const id of ids.slice(0, 3)) await gql('mutation($id:ID!){addToFridge(ingredientId:$id){name}}', { id }, auth(user));
r = await gql('mutation($id:ID!){addToFridge(ingredientId:$id){name}}', { id: ids[0] }, auth(user));
check('addToFridge repetido -> CONFLICT', code(r) === 'CONFLICT', r);
r = await gql('{myFridge{name} fridgeSuggestions(maxMissing:3){canPrepare matchedIngredients missingIngredients{name} recipe{name category{name}}}}', {}, auth(user));
check('nevera + sugerencias', r.data?.myFridge?.length >= 1 && Array.isArray(r.data?.fridgeSuggestions), r);
r = await gql('mutation{generateMealPlan{id}}', {}, auth(user));
check('generar plan sin metas -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);
r = await gql('mutation{updateMyMacros(input:{dailyCalories:2000,dailyProtein:150,dailyCarbs:200,dailyFat:60}){dailyCalories dailyFat}}', {}, auth(user));
check('updateMyMacros', r.data?.updateMyMacros?.dailyCalories === 2000, r);
r = await gql('mutation{updateMyMacros(input:{dailyCalories:5}){dailyCalories}}', {}, auth(user));
check('macros fuera de rango -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);
r = await gql('mutation{generateMealPlan{weekStartDate days{dayOfWeek meals{mealType recipe{name}} totals{calories}}}}', {}, auth(user));
check('generateMealPlan 7 días x 4 comidas', r.data?.generateMealPlan?.days?.length === 7 && r.data.generateMealPlan.days[0].meals.length === 4, r);
r = await gql('{myMealPlan{weekStartDate} myShoppingList{items{name quantity unit label}}}', {}, auth(user));
check('myMealPlan + myShoppingList', r.data?.myShoppingList?.items?.length > 0, r);
console.log('   ejemplo:', r.data?.myShoppingList?.items?.slice(0, 2).map((i) => i.label).join(' | '));

// CRUD de planes con dueño / ADMIN
const PLAN = 'id userId weekStartDate days{dayOfWeek meals{mealType recipe{id name}}}';
r = await gql(`{mealPlans{${PLAN}}}`, {}, auth(user));
const myPlan = r.data?.mealPlans?.[0];
check('mealPlans (USER ve los suyos)', r.data?.mealPlans?.length === 1 && myPlan.userId === userId, r);
r = await gql(`query($id:ID!){mealPlan(id:$id){${PLAN}}}`, { id: myPlan?.id }, auth(user));
check('mealPlan(id) del dueño', r.data?.mealPlan?.id === myPlan?.id, r);
r = await gql(`query($id:ID!){mealPlan(id:$id){id}}`, { id: myPlan?.id }, auth(admin));
check('mealPlan(id) por ADMIN', r.data?.mealPlan?.id === myPlan?.id, r);
const otherEmail = `otro${Date.now()}@example.com`;
await gql('mutation($i:RegisterInput!){register(input:$i){id}}', { i: { email: otherEmail, password: 'Secreta123' } });
const otherTok = (await gql('mutation($i:LoginInput!){login(input:$i){accessToken}}', { i: { email: otherEmail, password: 'Secreta123' } })).data?.login?.accessToken;
r = await gql(`query($id:ID!){mealPlan(id:$id){id}}`, { id: myPlan?.id }, auth(otherTok));
check('mealPlan(id) de otro usuario -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql(`mutation($id:ID!){removeMealPlan(id:$id)}`, { id: myPlan?.id }, auth(otherTok));
check('removeMealPlan de otro usuario -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql(`{mealPlans{id}}`, {}, auth(admin));
check('mealPlans (ADMIN ve todos)', r.data?.mealPlans?.length >= 1, r);
const firstRecipe = myPlan?.days?.[0]?.meals?.[0]?.recipe?.id;
const rid2 = (await gql('{recipes{id}}', {}, auth(admin))).data?.recipes?.find((x) => x.id !== firstRecipe)?.id;
r = await gql(`mutation($i:UpdateMealPlanEntryInput!){updateMealPlanEntry(input:$i){${PLAN}}}`, { i: { mealPlanId: myPlan?.id, dayOfWeek: 1, mealType: myPlan?.days?.[0]?.meals?.[0]?.mealType, recipeId: rid2 } }, auth(user));
check('updateMealPlanEntry cambia la receta', r.data?.updateMealPlanEntry?.days?.[0]?.meals?.[0]?.recipe?.id === rid2, r);
r = await gql(`mutation($i:UpdateMealPlanEntryInput!){updateMealPlanEntry(input:$i){id}}`, { i: { mealPlanId: myPlan?.id, dayOfWeek: 9, mealType: 'LUNCH', recipeId: rid2 } }, auth(user));
check('updateMealPlanEntry día inválido -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);
r = await gql('mutation($u:ID!){generateMealPlan(userId:$u){id}}', { u: userId }, auth(otherTok));
check('generateMealPlan para otro usuario siendo USER -> FORBIDDEN', code(r) === 'FORBIDDEN', r);
r = await gql(`mutation($id:ID!){removeMealPlan(id:$id)}`, { id: myPlan?.id }, auth(admin));
check('removeMealPlan por ADMIN', r.data?.removeMealPlan === true, r);
r = await gql(`{mealPlans{id}}`, {}, auth(user));
check('el plan ya no existe', r.data?.mealPlans?.length === 0, r);
r = await gql('mutation{generateMealPlan{id}}', {}, auth(user));
check('se puede volver a generar', !!r.data?.generateMealPlan?.id, r);


// 2FA y logout
r = await gql('mutation{enableTwoFactor{secret}}', {}, auth(user));
check('enableTwoFactor', !!r.data?.enableTwoFactor?.secret, r);
r = await gql('mutation{verifyTwoFactor(input:{code:"000000"}){message}}', {}, auth(user));
check('verifyTwoFactor código malo -> BAD_USER_INPUT', code(r) === 'BAD_USER_INPUT', r);
r = await gql('mutation{logout}', {}, auth(user));
check('logout', r.data?.logout === true, r);
r = await gql('{me{id}}', {}, auth(user));
check('token cerrado -> UNAUTHENTICATED', code(r) === 'UNAUTHENTICATED', r);
r = await gql('{campoInexistente}', {}, auth(admin));
check('consulta inválida -> GRAPHQL_VALIDATION_FAILED', code(r) === 'GRAPHQL_VALIDATION_FAILED', r);

console.log(fails === 0 ? '\nTODO OK' : `\n${fails} FALLAS`);
