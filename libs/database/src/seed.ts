import { AppDataSource } from './data-source';
import { seedComplianceTemplates } from './seeders/compliance.seeder';
import { seedSubscriptionPlans } from './seeders/plan.seeder';

// Stable UUIDs — must match IAM seed-demo-industries.ts
const DEMO_TENANT_IDS = [
  '11100001-1111-4111-a111-111111111111', // SunPharma Manufacturing Demo
  '22200002-2222-4222-a222-222222222221', // Arvind Mills Demo
  '33300003-3333-4333-a333-333333333331', // Apollo Healthcare Demo
];

async function runSeed() {
  try {
    console.log('Connecting to database...');
    await AppDataSource.initialize();

    console.log('Running compliance seeder for default tenant...');
    await seedComplianceTemplates(AppDataSource);

    for (const tenantId of DEMO_TENANT_IDS) {
      console.log(`Running compliance seeder for demo tenant ${tenantId}...`);
      await seedComplianceTemplates(AppDataSource, tenantId);
    }

    console.log('Running subscription plan seeder...');
    await seedSubscriptionPlans(AppDataSource);

    console.log('Seeding completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error during seeding:', error);
    process.exit(1);
  }
}

runSeed();
