/**
 * Seed script: inserts the Sprint 7 process workflow definitions into the DB.
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register apps/api/scripts/seed-process-definitions.ts
 *
 * Idempotent — safe to run multiple times.
 */

import 'reflect-metadata';
import { AppDataSource } from '@aiopsxpert/database';
import { WorkflowDefinitionEntity } from '../../../libs/database/src/entities/workflow-definition.entity';
import { WorkflowDefinitionVersionEntity } from '../../../libs/database/src/entities/workflow-definition-version.entity';
import {
  lcTabletCompressionV1Seed,
  LC_TABLET_COMPRESSION_V1_DEFINITION_ID,
  LC_TABLET_COMPRESSION_V1_VERSION_ID,
} from '@aiopsxpert/process-workflow';

const TENANT_ID = process.env.SEED_TENANT_ID ?? 'seed_tenant_001';

async function main() {
  await AppDataSource.initialize();

  const defRepo = AppDataSource.getRepository(WorkflowDefinitionEntity);
  const versionRepo = AppDataSource.getRepository(WorkflowDefinitionVersionEntity);

  // Upsert definition
  const existing = await defRepo.findOne({ where: { id: LC_TABLET_COMPRESSION_V1_DEFINITION_ID, tenantId: TENANT_ID } });
  if (!existing) {
    await defRepo.save({
      id: LC_TABLET_COMPRESSION_V1_DEFINITION_ID,
      tenantId: TENANT_ID,
      code: 'LC-TABLET-COMPRESSION',
      name: 'Line Clearance — Tablet Compression',
      category: 'line_clearance',
      description: 'Schedule M compliant line clearance for tablet compression area.',
      isActive: true,
      createdBy: 'system_seed',
    });
    console.log('Inserted WorkflowDefinition:', LC_TABLET_COMPRESSION_V1_DEFINITION_ID);
  } else {
    console.log('WorkflowDefinition already exists, skipping.');
  }

  // Upsert version
  const existingVersion = await versionRepo.findOne({ where: { id: LC_TABLET_COMPRESSION_V1_VERSION_ID, tenantId: TENANT_ID } });
  if (!existingVersion) {
    await versionRepo.save({
      id: lcTabletCompressionV1Seed.id,
      tenantId: TENANT_ID,
      definitionId: lcTabletCompressionV1Seed.definitionId,
      versionNumber: lcTabletCompressionV1Seed.versionNumber,
      displayName: lcTabletCompressionV1Seed.displayName,
      stages: lcTabletCompressionV1Seed.stages,
      frozenAt: lcTabletCompressionV1Seed.frozenAt,
      frozenBy: lcTabletCompressionV1Seed.frozenBy,
      createdBy: lcTabletCompressionV1Seed.createdBy,
    });
    console.log('Inserted WorkflowDefinitionVersion:', LC_TABLET_COMPRESSION_V1_VERSION_ID);
  } else {
    console.log('WorkflowDefinitionVersion already exists, skipping.');
  }

  await AppDataSource.destroy();
  console.log('Seeding complete.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
