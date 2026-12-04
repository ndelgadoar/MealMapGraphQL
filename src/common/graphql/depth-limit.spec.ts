import { buildSchema, parse, validate } from 'graphql';
import { depthLimit } from './depth-limit.js';

const schema = buildSchema(`
  type Node { id: ID! child: Node }
  type Query { node: Node }
`);

const run = (query: string, max: number) =>
  validate(schema, parse(query), [depthLimit(max)]).map((e) => e.message);

describe('depthLimit', () => {
  it('acepta una consulta dentro del límite', () => {
    expect(run('{ node { id child { id } } }', 3)).toEqual([]);
  });

  it('rechaza una consulta que lo supera', () => {
    const errors = run('{ node { child { child { child { id } } } } }', 3);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('máximo permitido es 3');
  });

  it('cuenta la profundidad que viene de los fragments', () => {
    const query = `
      query { node { ...A } }
      fragment A on Node { child { ...B } }
      fragment B on Node { child { child { id } } }`;
    expect(run(query, 3)).toHaveLength(1);
    expect(run(query, 5)).toEqual([]);
  });

  it('no cuenta la introspección ni se rompe con fragments circulares', () => {
    expect(run('{ __schema { types { name } } }', 1)).toEqual([]);
    const cyclic = `
      query { node { ...A } }
      fragment A on Node { child { ...B } }
      fragment B on Node { child { ...A } }`;
    expect(() => run(cyclic, 8)).not.toThrow();
  });
});
