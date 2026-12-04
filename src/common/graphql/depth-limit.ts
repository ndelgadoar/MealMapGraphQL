import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type FragmentDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
} from 'graphql';

// Profundidad máxima permitida en una operación. Con relaciones circulares
// (usuario -> plan -> días -> comidas -> receta -> ingredientes...) evita consultas
// que obliguen al servidor a recorrer niveles sin fin.
export const MAX_QUERY_DEPTH = 8;

// Regla de validación de GraphQL: rechaza la operación (GRAPHQL_VALIDATION_FAILED)
// antes de ejecutarla si supera `maxDepth` niveles. Los fragments cuentan como parte de la rama que los usa.
export function depthLimit(maxDepth: number = MAX_QUERY_DEPTH) {
  return (context: ValidationContext): ASTVisitor => {
    const fragments = new Map<string, FragmentDefinitionNode>();
    for (const definition of context.getDocument().definitions) {
      if (definition.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(definition.name.value, definition);
      }
    }

    // Profundidad de un conjunto de selección; `visiting` evita ciclos entre fragments
    const depthOf = (
      selectionSet: SelectionSetNode,
      visiting: Set<string>,
    ): number => {
      let deepest = 0;
      for (const selection of selectionSet.selections) {
        let depth = 0;
        if (selection.kind === Kind.FIELD) {
          if (selection.name.value.startsWith('__')) continue;
          depth = selection.selectionSet
            ? 1 + depthOf(selection.selectionSet, visiting)
            : 1;
        } else if (selection.kind === Kind.INLINE_FRAGMENT) {
          depth = depthOf(selection.selectionSet, visiting);
        } else {
          const name = selection.name.value;
          const fragment = fragments.get(name);
          if (fragment && !visiting.has(name)) {
            depth = depthOf(
              fragment.selectionSet,
              new Set([...visiting, name]),
            );
          }
        }
        deepest = Math.max(deepest, depth);
      }
      return deepest;
    };

    return {
      OperationDefinition(operation) {
        const depth = depthOf(operation.selectionSet, new Set());
        if (depth > maxDepth) {
          context.reportError(
            new GraphQLError(
              `La operación tiene ${depth} niveles de profundidad y el máximo permitido es ${maxDepth}`,
              { nodes: [operation] },
            ),
          );
        }
      },
    };
  };
}
