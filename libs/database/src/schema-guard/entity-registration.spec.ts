import { join } from 'path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { entitiesPendingRegistration } from './entity-exemptions';
import { declaredEntities, EntitySource, parse, readEntitySources, readSource } from './entity-scanner';

const ENTITIES_LIST_NAME = 'entities';

function registeredEntityNames(dataSourceText: string): Set<string> {
  const sourceFile = parse('data-source.ts', dataSourceText);
  const declaration = sourceFile.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find((candidate) => ts.isIdentifier(candidate.name) && candidate.name.text === ENTITIES_LIST_NAME);

  if (!declaration?.initializer || !ts.isArrayLiteralExpression(declaration.initializer)) {
    throw new Error(`data-source.ts has no array literal named '${ENTITIES_LIST_NAME}'`);
  }
  return new Set(declaration.initializer.elements.filter(ts.isIdentifier).map((element) => element.text));
}

function findRegistrationProblems(
  entitySources: EntitySource[],
  dataSourceText: string,
  pendingRegistration: Readonly<Record<string, string>>,
): string[] {
  const declared = entitySources.flatMap(declaredEntities);
  const declaredNames = new Set(declared.map((entity) => entity.className));
  const registeredNames = registeredEntityNames(dataSourceText);
  const pendingNames = new Set(Object.keys(pendingRegistration));

  const unregistered = declared
    .filter((entity) => !registeredNames.has(entity.className) && !pendingNames.has(entity.className))
    .map(
      (entity) =>
        `${entity.className} in ${entity.fileName} is not in the entities list in data-source.ts: ` +
        'register it, or add it to entitiesPendingRegistration with the task that registers it',
    );
  const stale = [...pendingNames]
    .filter((className) => registeredNames.has(className))
    .map((className) => `${className} is registered in data-source.ts: remove its stale entry from entitiesPendingRegistration`);
  const unknown = [...pendingNames]
    .filter((className) => !declaredNames.has(className))
    .map((className) => `entitiesPendingRegistration names ${className}, but no @Entity class has that name`);

  return [...unregistered, ...stale, ...unknown];
}

const DATA_SOURCE_FILE = join(__dirname, '..', 'data-source.ts');

function fixtureEntity(className: string): EntitySource {
  return {
    fileName: 'fixture.entity.ts',
    sourceText: `@Entity('fixtures')\nexport class ${className} {}`,
  };
}

describe('entity registration guard', () => {
  it('#9 TC1 an unregistered entity class fails the registration check', () => {
    const problems = findRegistrationProblems(
      [fixtureEntity('FixtureEntity')],
      'export const entities = [];',
      {},
    );

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('FixtureEntity');
    expect(problems[0]).toContain('fixture.entity.ts');
  });

  it('#9 TC2 every entity in the entities folder is registered or exempt', () => {
    const problems = findRegistrationProblems(
      readEntitySources(),
      readSource(DATA_SOURCE_FILE),
      entitiesPendingRegistration,
    );

    expect(problems).toEqual([]);
  });

  it('#9 TC3 a registered entity still listed as pending fails', () => {
    const problems = findRegistrationProblems(
      [fixtureEntity('FixtureEntity')],
      'export const entities = [FixtureEntity];',
      { FixtureEntity: '#99' },
    );

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('FixtureEntity');
    expect(problems[0]).toContain('remove');
  });

  it('#9 TC4 an exemption naming no entity fails', () => {
    const problems = findRegistrationProblems([], 'export const entities = [];', {
      GhostEntity: '#99',
    });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('GhostEntity');
  });
});
