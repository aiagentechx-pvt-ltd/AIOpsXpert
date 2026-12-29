/**
 * Finds the entity classes in the source files of the `entities` folder, for the tests in this folder.
 * It imports `typescript`, a development package, so do not export it from `src/index.ts`, and keep its
 * path in the `exclude` list of `tsconfig.lib.json`.
 */
import { basename, join } from 'path';
import ts from 'typescript';

export interface EntitySource {
  fileName: string;
  sourceText: string;
}

export interface DeclaredEntity {
  className: string;
  fileName: string;
}

export const ENTITIES_DIR = join(__dirname, '..', 'entities');
const ENTITY_DECORATOR = 'Entity';

export function parse(fileName: string, sourceText: string): ts.SourceFile {
  return ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
}

function hasEntityDecorator(classNode: ts.ClassDeclaration): boolean {
  return (ts.getDecorators(classNode) ?? []).some(
    (decorator) =>
      ts.isCallExpression(decorator.expression) &&
      ts.isIdentifier(decorator.expression.expression) &&
      decorator.expression.expression.text === ENTITY_DECORATOR,
  );
}

// Entity files are parsed, not imported: their decorators throw under the unit test config.
export function declaredEntities(entitySource: EntitySource): DeclaredEntity[] {
  const sourceFile = parse(entitySource.fileName, entitySource.sourceText);
  return sourceFile.statements
    .filter(ts.isClassDeclaration)
    .filter(hasEntityDecorator)
    .flatMap((classNode) => (classNode.name ? [{ className: classNode.name.text, fileName: entitySource.fileName }] : []));
}

export function readSource(filePath: string): string {
  const sourceText = ts.sys.readFile(filePath);
  if (sourceText === undefined) {
    throw new Error(`Cannot read ${filePath}`);
  }
  return sourceText;
}

export function readEntitySources(): EntitySource[] {
  return ts.sys
    .readDirectory(ENTITIES_DIR, ['.ts'])
    .map((filePath) => ({ fileName: basename(filePath), sourceText: readSource(filePath) }));
}
