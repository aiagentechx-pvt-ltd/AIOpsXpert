import { MigrationPlaybook, MigrationSource } from '@aiopsxpert/domain';

export const MIGRATION_PLAYBOOKS: MigrationPlaybook[] = [
  {
    id: 'maintainx-full-migration',
    name: 'MaintainX Full Migration',
    description: 'Complete migration from MaintainX to AIAgentX, including sites, assets, and active work orders.',
    source: MigrationSource.MaintainX,
    steps: [
      {
        order: 1,
        templateId: 'maintainx-sites',
        description: 'Import all locations and sub-locations.',
        isRequired: true
      },
      {
        order: 2,
        templateId: 'maintainx-assets',
        description: 'Import machinery, vehicles, and equipment linked to sites.',
        isRequired: true
      },
      {
        order: 3,
        templateId: 'maintainx-work-orders',
        description: 'Import open and recurring work orders.',
        isRequired: false
      }
    ]
  },
  {
    id: 'upkeep-basic-migration',
    name: 'UpKeep Quick Start',
    description: 'Fast-track your UpKeep data into AIAgentX focusing on assets and open work orders.',
    source: MigrationSource.UpKeep,
    steps: [
      {
        order: 1,
        templateId: 'upkeep-assets',
        description: 'Import asset inventory.',
        isRequired: true
      },
      {
        order: 2,
        templateId: 'upkeep-work-orders',
        description: 'Import active maintenance tasks.',
        isRequired: true
      }
    ]
  }
];
