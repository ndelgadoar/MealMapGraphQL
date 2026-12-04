import type { ApolloDriverConfig } from '@nestjs/apollo';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { depthLimit } from './common/graphql/depth-limit.js';
import { formatGraphQLError } from './common/graphql/graphql-error.js';

// Configuración de GraphQL compartida por la app y las pruebas.
// - Enfoque code-first: el esquema se genera a partir de las clases decoradas (@ObjectType,
//   @InputType...). En desarrollo se escribe también en schema.gql para poder leerlo.
// - El request de Express viaja en el contexto: los guards leen de ahí el header Authorization.
export function buildGraphQLOptions(): Omit<ApolloDriverConfig, 'driver'> {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    autoSchemaFile: isProduction ? true : 'schema.gql',
    sortSchema: true,
    path: '/graphql',
    context: ({ req }: { req: unknown }) => ({ req }),
    formatError: formatGraphQLError,
    // Rechaza consultas demasiado profundas antes de ejecutarlas
    validationRules: [depthLimit()],
    introspection: true,
    includeStacktraceInErrorResponses: false,
    // Sandbox de Apollo embebido en /graphql (también en producción, para poder probar la API)
    playground: false,
    plugins: [
      ApolloServerPluginLandingPageLocalDefault({
        embed: true,
        includeCookies: false,
      }),
    ],
  };
}
