/**
 * Throwaway helper: materialise the FULL entity schema into a scratch database
 * using TypeORM synchronize, so it can be diffed against what the migration
 * chain actually produces.
 *
 * This is a diagnostic tool, not part of the app. It must never point at a
 * real database -- synchronize rewrites schema to match entities.
 *
 *   DATABASE_URL=postgres://scratch:scratchpw@localhost:15432/entities \
 *     npx ts-node --require tsconfig-paths/register scripts/sync-entities-scratch.ts
 */
import { DataSource } from 'typeorm';
import { AppDataSource } from '../libs/database/src/data-source';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  if (!/localhost|127\.0\.0\.1/.test(url)) {
    throw new Error('Refusing to run against a non-local database: ' + url.replace(/:[^:@]+@/, ':***@'));
  }

  const opts: any = { ...(AppDataSource.options as any) };
  const ds = new DataSource({
    ...opts,
    url,
    synchronize: true,
    migrations: [],
    logging: false,
  });

  await ds.initialize();
  const rows = await ds.query(
    `SELECT table_name FROM information_schema.tables
      WHERE table_schema='public' AND table_type='BASE TABLE'
      ORDER BY table_name`
  );
  console.log('TABLES_START');
  for (const r of rows) console.log(r.table_name);
  console.log('TABLES_END');
  console.error(`synchronized ${rows.length} tables`);
  await ds.destroy();
}

main().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
