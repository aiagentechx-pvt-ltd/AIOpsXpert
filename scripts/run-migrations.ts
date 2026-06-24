import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();
import { AppDataSource } from '../libs/database/src/data-source';

async function main() {
  try {
    await AppDataSource.initialize();
    console.log('Database connected. Running pending migrations...');
    const migrations = await AppDataSource.runMigrations({ transaction: 'each' });
    if (migrations.length === 0) {
      console.log('No pending migrations.');
    } else {
      console.log(`Ran ${migrations.length} migration(s):`);
      for (const m of migrations) {
        console.log(' ✅', m.name);
      }
    }
    await AppDataSource.destroy();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

main();
