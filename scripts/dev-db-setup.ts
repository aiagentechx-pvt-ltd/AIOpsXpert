/**
 * One-time dev setup: creates all tables from entities (synchronize),
 * then marks all migration files as already run so incremental
 * migrations don't conflict with the freshly-synced schema.
 *
 * Usage: npx ts-node --transpile-only -r tsconfig-paths/register --project tsconfig.base.json scripts/dev-db-setup.ts
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import * as path from 'path';
import * as fs from 'fs';
import { DataSource } from 'typeorm';
import { AppDataSource, entities } from '../libs/database/src/data-source';

async function main() {
  console.log('Connecting to database...');
  // Synchronize datasource — creates/updates all tables from entities
  const syncSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    entities,
    synchronize: true,
    logging: false,
  });

  await syncSource.initialize();
  console.log('Schema synchronized — all tables created.');
  await syncSource.destroy();

  // Now initialize AppDataSource (migrations mode) and stamp all migrations
  await AppDataSource.initialize();
  const queryRunner = AppDataSource.createQueryRunner();

  // Ensure migrations table exists
  await queryRunner.query(`
    CREATE TABLE IF NOT EXISTS "migrations" (
      "id" SERIAL PRIMARY KEY,
      "timestamp" bigint NOT NULL,
      "name" varchar NOT NULL
    )
  `);

  // Collect all migration files
  const migrationsDir = path.join(__dirname, '../libs/database/src/migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.ts') && f !== 'README.md')
    .sort();

  for (const file of files) {
    // Parse timestamp and class name from filename e.g. 1716000000000-AddGstFields.ts
    const match = file.match(/^(\d+)-(.+)\.ts$/);
    if (!match) continue;
    const timestamp = match[1];
    const suffix = match[2].replace(/-/g, '');

    // Dynamic import to get the class name
    const mod = await import(path.join(migrationsDir, file));
    const cls = Object.values(mod)[0] as any;
    if (!cls) continue;
    const instance = new cls();
    const name: string = instance.name ?? `${suffix}${timestamp}`;

    const existing = await queryRunner.query(
      `SELECT id FROM "migrations" WHERE name = $1`, [name]
    );
    if (existing.length === 0) {
      await queryRunner.query(
        `INSERT INTO "migrations" (timestamp, name) VALUES ($1, $2)`,
        [parseInt(timestamp), name]
      );
      console.log(' ✅ stamped', name);
    } else {
      console.log(' ⏭  already stamped', name);
    }
  }

  await queryRunner.release();
  await AppDataSource.destroy();
  console.log('\nDev DB setup complete. Run the app with: npx nx serve api');
  process.exit(0);
}

main().catch(err => {
  console.error('Setup failed:', err);
  process.exit(1);
});
