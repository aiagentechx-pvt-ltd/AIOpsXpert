/**
 * Schema drift test.
 *
 * Precondition: DATABASE_URL (or TEST_DATABASE_URL) points at a plain Postgres database
 * built only by `npm run migration:run`, as in .github/workflows/migrations.yml. This test
 * never runs migrations itself: `data-source.ts` loads none under Vitest. With TimescaleDB
 * installed, hypertables add indexes the entities do not declare, and the test fails.
 *
 * It compares the statements TypeORM's schema builder would run to make that database
 * match every entity class with `schema-drift-baseline.txt`, the known differences.
 * It only reads: `SchemaBuilder.log()` returns the SQL it would run, and nothing is executed.
 */
import { join } from 'path';
import ts from 'typescript';
import { Column, DataSource, Entity, getMetadataArgsStorage, PrimaryColumn } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as entityBarrelExports from '../entities';
import * as databaseBarrelExports from '../index';

const BASELINE_FILE = join(__dirname, 'schema-drift-baseline.txt');
const ENTITIES_DIR = join(__dirname, '..', 'entities');
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
const MIGRATION_FILE_EXTENSIONS = ['.ts', '.js'];
const BASELINE_COMMENT_PREFIX = '--';
// Matched at the start of a line, so `@Entity(` inside a comment or string is not counted.
const ENTITY_DECORATOR_START = '@Entity(';
const DRIFT_FIXTURE_TABLE = 'schema_drift_fixture';

/** A class TypeORM holds metadata for, in the form a DataSource accepts in `entities`. */
type EntityClass = ReturnType<typeof getMetadataArgsStorage>['tables'][number]['target'];

interface DriftComparison {
  newStatements: string[];
  staleBaselineLines: string[];
}

function normaliseStatements(queries: string[]): string[] {
  const collapsed = queries.map((query) => query.replace(/\s+/g, ' ').trim());
  return [...new Set(collapsed)].sort();
}

function parseBaseline(baselineText: string): string[] {
  return baselineText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith(BASELINE_COMMENT_PREFIX));
}

function compareWithBaseline(statements: string[], baselineLines: string[]): DriftComparison {
  const baseline = new Set(baselineLines);
  const produced = new Set(statements);
  return {
    newStatements: statements.filter((statement) => !baseline.has(statement)),
    staleBaselineLines: baselineLines.filter((line) => !produced.has(line)),
  };
}

function describeDrift(comparison: DriftComparison): string[] {
  const newStatementProblems = comparison.newStatements.map(
    (statement) => `New drift, fix the entity or add an additive migration: ${statement}`,
  );
  const staleLineProblems = comparison.staleBaselineLines.map(
    (line) => `Drift fixed, delete this line from schema-drift-baseline.txt: ${line}`,
  );
  return [...newStatementProblems, ...staleLineProblems];
}

// Guards against a migration run that matched no files and still reported success.
function appliedMigrationsProblem(migrationFileNames: string[], appliedMigrationCount: number): string | undefined {
  if (appliedMigrationCount >= migrationFileNames.length) {
    return undefined;
  }
  return `expected ${migrationFileNames.length} applied migrations, found ${appliedMigrationCount}`;
}

@Entity(DRIFT_FIXTURE_TABLE)
class SchemaDriftFixtureEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 40 })
  label!: string;
}

function readRequiredFile(filePath: string): string {
  const fileText = ts.sys.readFile(filePath);
  if (fileText === undefined) {
    throw new Error(`Cannot read ${filePath}`);
  }
  return fileText;
}

function countDecoratorLines(sourceText: string): number {
  return sourceText.split(/\r?\n/).filter((line) => line.trimStart().startsWith(ENTITY_DECORATOR_START)).length;
}

function countEntityDecorators(): number {
  return ts.sys
    .readDirectory(ENTITIES_DIR, ['.ts'])
    .map((filePath) => countDecoratorLines(readRequiredFile(filePath)))
    .reduce((total, count) => total + count, 0);
}

// Every class is taken from the barrels, not the data source's `entities` list, so
// unregistered entities are covered. Both barrels are read because some entity files
// are exported only from `src/index.ts`, not from `entities/index.ts`. TypeORM's metadata
// also holds classes decorated elsewhere (such as this file's fixture), so only
// exported classes are kept.
function loadEntityClasses(): EntityClass[] {
  const exportedValues = new Set<unknown>([
    ...Object.values(entityBarrelExports),
    ...Object.values(databaseBarrelExports),
  ]);
  const entityClasses = getMetadataArgsStorage()
    .tables.filter((table) => table.type === 'regular' && exportedValues.has(table.target))
    .map((table) => table.target);

  const decoratorCount = countEntityDecorators();
  if (entityClasses.length !== decoratorCount) {
    throw new Error(
      `Loaded ${entityClasses.length} entity classes from the barrels, but ${ENTITIES_DIR} has ` +
        `${decoratorCount} @Entity decorators: export every entity file from entities/index.ts or src/index.ts`,
    );
  }
  return entityClasses;
}

function migrationFileNames(): string[] {
  return ts.sys.readDirectory(MIGRATIONS_DIR, MIGRATION_FILE_EXTENSIONS);
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL or TEST_DATABASE_URL must point at a database built by npm run migration:run');
  }
  return url;
}

async function connectReadOnly(entityClasses: EntityClass[]): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl(),
    entities: entityClasses,
    synchronize: false,
    migrationsRun: false,
    // TypeORM otherwise runs CREATE EXTENSION on connect; this test must not change the database.
    installExtensions: false,
    logging: false,
  });
  return dataSource.initialize();
}

async function driftStatements(dataSource: DataSource): Promise<string[]> {
  const schemaLog = await dataSource.driver.createSchemaBuilder().log();
  return normaliseStatements(schemaLog.upQueries.map((upQuery) => upQuery.query));
}

async function countRows(dataSource: DataSource, sql: string): Promise<number> {
  const [row] = await dataSource.query<{ count: string }[]>(sql);
  return Number(row.count);
}

function countPublicTables(dataSource: DataSource): Promise<number> {
  return countRows(
    dataSource,
    "SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public'",
  );
}

function countAppliedMigrations(dataSource: DataSource): Promise<number> {
  return countRows(dataSource, 'SELECT count(*) AS count FROM migrations');
}

describe('schema drift comparison', () => {
  it('#10 TC3 a stale baseline line fails', () => {
    const comparison = compareWithBaseline(
      ['ALTER TABLE "a" ADD "x" integer'],
      ['ALTER TABLE "a" ADD "x" integer', 'ALTER TABLE "b" DROP COLUMN "y"'],
    );

    expect(comparison).toEqual({ newStatements: [], staleBaselineLines: ['ALTER TABLE "b" DROP COLUMN "y"'] });
    expect(describeDrift(comparison).join('\n')).toContain('ALTER TABLE "b" DROP COLUMN "y"');
  });
});

describe('schema drift against a migration-built database', () => {
  let entityClasses: EntityClass[];
  let dataSource: DataSource;
  let baselineLines: string[];

  beforeAll(async () => {
    entityClasses = loadEntityClasses();
    dataSource = await connectReadOnly(entityClasses);
    baselineLines = parseBaseline(readRequiredFile(BASELINE_FILE));
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('#10 TC1 a migration-built database matches the entities except the baseline', async () => {
    const appliedMigrationCount = await countAppliedMigrations(dataSource);
    expect(appliedMigrationsProblem(migrationFileNames(), appliedMigrationCount)).toBeUndefined();

    const comparison = compareWithBaseline(await driftStatements(dataSource), baselineLines);

    expect(describeDrift(comparison)).toEqual([]);
  });

  it('#10 TC2 a new drift statement fails with the statement printed', async () => {
    const fixtureDataSource = await connectReadOnly([...entityClasses, SchemaDriftFixtureEntity]);
    try {
      const comparison = compareWithBaseline(await driftStatements(fixtureDataSource), baselineLines);
      const createFixtureTable = comparison.newStatements.find((statement) =>
        statement.startsWith(`CREATE TABLE "${DRIFT_FIXTURE_TABLE}"`),
      );

      expect(createFixtureTable).toBeDefined();
      expect(describeDrift(comparison).join('\n')).toContain(createFixtureTable);
    } finally {
      await fixtureDataSource.destroy();
    }
  });

  it('#10 TC4 fewer applied migrations than files fails', async () => {
    const appliedMigrationCount = await countAppliedMigrations(dataSource);
    const oneMoreThanApplied = [...migrationFileNames(), 'unapplied-migration.ts'];

    expect(appliedMigrationsProblem(oneMoreThanApplied, appliedMigrationCount)).toBe(
      `expected ${oneMoreThanApplied.length} applied migrations, found ${appliedMigrationCount}`,
    );
  });

  it('#10 TC5 the drift check leaves the schema unchanged', async () => {
    const tablesBefore = await countPublicTables(dataSource);
    const migrationsBefore = await countAppliedMigrations(dataSource);

    // A fresh connection, so connecting is checked as well as the schema builder.
    const checkedDataSource = await connectReadOnly(entityClasses);
    try {
      await driftStatements(checkedDataSource);
    } finally {
      await checkedDataSource.destroy();
    }

    expect(await countPublicTables(dataSource)).toBe(tablesBefore);
    expect(await countAppliedMigrations(dataSource)).toBe(migrationsBefore);
  });
});
