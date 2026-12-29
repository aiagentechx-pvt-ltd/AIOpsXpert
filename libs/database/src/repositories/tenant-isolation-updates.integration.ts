import {
  AssignmentStrategyType,
  AutomationTriggerEvent,
  DesignationTier,
  EscalationActionType,
  EscalationTriggerCondition,
  ProcedureCategory,
  ReportType,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppDataSource } from '../data-source';
import { AssetNoteEntity } from '../entities/asset-note.entity';
import { AssignmentRuleEntity } from '../entities/assignment-rule.entity';
import { AutomationRuleEntity } from '../entities/automation-rule.entity';
import type { BaseTenantEntity } from '../entities/base.entity';
import { DesignationEntity } from '../entities/designation.entity';
import { EscalationRuleEntity } from '../entities/escalation-rule.entity';
import { ProcedureStepEntity } from '../entities/procedure-step.entity';
import { ProcedureEntity } from '../entities/procedure.entity';
import { ReportDefinitionEntity } from '../entities/report-definition.entity';
import { ScheduledReportEntity } from '../entities/scheduled-report.entity';
import { SparePartEntity } from '../entities/spare-part.entity';
import { TypeOrmAssetNoteRepository } from './asset-note.repository';
import { TypeOrmAssignmentRuleRepository } from './typeorm-assignment-rule.repository';
import { TypeOrmAutomationRuleRepository } from './typeorm-automation-rule.repository';
import { TypeOrmDesignationRepository } from './typeorm-designation.repository';
import { TypeOrmEscalationRuleRepository } from './typeorm-escalation-rule.repository';
import { TypeOrmProcedureRepository } from './typeorm-procedure.repository';
import { TypeOrmReportRepository } from './typeorm-report.repository';
import { TypeOrmSparePartRepository } from './typeorm-spare-part.repository';

/** `fields` is what a new record needs besides its tenant, and `change` is what an update may alter. */
const RECORDS = [
  {
    record: 'assignment rule',
    entity: AssignmentRuleEntity,
    fields: {
      name: 'Nearest technician',
      priority: 1,
      conditions: {},
      strategy: {
        type: AssignmentStrategyType.LeastLoaded,
        requireAllMandatorySkills: true,
        preferHigherProficiency: false,
        allowCrossSkill: false,
        maxConcurrentTasks: 3,
        autoAssign: true,
      },
    },
    change: { name: 'Changed' },
    repository: () => new TypeOrmAssignmentRuleRepository(AppDataSource.getRepository(AssignmentRuleEntity)),
  },
  {
    record: 'automation rule',
    entity: AutomationRuleEntity,
    fields: { name: 'Tell the supervisor', triggerEvent: AutomationTriggerEvent.WoCreated, conditions: [], actions: [] },
    change: { name: 'Changed' },
    repository: () => new TypeOrmAutomationRuleRepository(AppDataSource.getRepository(AutomationRuleEntity)),
  },
  {
    record: 'designation',
    entity: DesignationEntity,
    fields: { name: 'Fitter', code: 'FIT', defaultRoleTypes: [], tier: DesignationTier.Field },
    change: { name: 'Changed' },
    repository: () => new TypeOrmDesignationRepository(AppDataSource.getRepository(DesignationEntity)),
  },
  {
    record: 'escalation rule',
    entity: EscalationRuleEntity,
    fields: {
      name: 'Late start',
      triggerCondition: EscalationTriggerCondition.TaskNotStarted,
      delayMinutes: 30,
      escalationAction: EscalationActionType.NotifySupervisor,
    },
    change: { name: 'Changed' },
    repository: () => new TypeOrmEscalationRuleRepository(AppDataSource.getRepository(EscalationRuleEntity)),
  },
  {
    record: 'procedure',
    entity: ProcedureEntity,
    fields: { title: 'Grease the bearing', description: 'Every month', category: ProcedureCategory.Maintenance },
    change: { title: 'Changed' },
    repository: () =>
      new TypeOrmProcedureRepository(
        AppDataSource.getRepository(ProcedureEntity),
        AppDataSource.getRepository(ProcedureStepEntity),
      ),
  },
  {
    record: 'report definition',
    entity: ReportDefinitionEntity,
    fields: { name: 'Downtime', type: ReportType.Custom, config: {} },
    change: { name: 'Changed' },
    repository: () =>
      new TypeOrmReportRepository(
        AppDataSource.getRepository(ReportDefinitionEntity),
        AppDataSource.getRepository(ScheduledReportEntity),
      ),
  },
  {
    record: 'spare part',
    entity: SparePartEntity,
    fields: { name: 'Bearing', partNumber: 'P-1', category: 'bearings', siteId: uuidv4(), unitOfMeasure: 'piece' },
    change: { name: 'Changed' },
    repository: () => new TypeOrmSparePartRepository(AppDataSource.getRepository(SparePartEntity)),
  },
  {
    record: 'asset note',
    entity: AssetNoteEntity,
    fields: { assetId: uuidv4(), authorId: 'user-1', noteType: 'observation', body: 'Runs hot' },
    change: { body: 'Changed' },
    repository: () => new TypeOrmAssetNoteRepository(AppDataSource.getRepository(AssetNoteEntity)),
  },
];

describe('Tenant Isolation Integration (updates)', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  /** What a record never takes over from an update. */
  const otherIdentity = () => ({ id: uuidv4(), tenantId: TENANT_B, createdAt: new Date('2020-01-01') });

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  afterEach(async () => {
    for (const { entity } of RECORDS) {
      await AppDataSource.getRepository<BaseTenantEntity>(entity).delete({ tenantId: TENANT_A });
      await AppDataSource.getRepository<BaseTenantEntity>(entity).delete({ tenantId: TENANT_B });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it.each(RECORDS)('#549 TC1 an updated $record keeps its id and its tenant', async ({ entity, fields, change, repository }) => {
    const table = AppDataSource.getRepository<BaseTenantEntity>(entity);
    const { id, createdAt } = await table.save({ ...fields, tenantId: TENANT_A });
    const updates = { ...change, ...otherIdentity() };

    const updated = await repository().update(TENANT_A, id, updates);

    expect(updated).toMatchObject({ ...change, id, tenantId: TENANT_A });
    expect(await table.findOneBy({ id })).toMatchObject({ ...change, tenantId: TENANT_A, createdAt });
    expect(await table.countBy({ tenantId: TENANT_B })).toBe(0);
  });

  it.each(RECORDS)(
    '#549 TC2 the stored $record is returned when nothing is left to change',
    async ({ entity, fields, repository }) => {
      const table = AppDataSource.getRepository<BaseTenantEntity>(entity);
      const { id } = await table.save({ ...fields, tenantId: TENANT_A });
      const stored = await table.findOneBy({ id });
      const asRead = await repository().findById(TENANT_A, id);

      const updated = await repository().update(TENANT_A, id, otherIdentity());

      expect(updated).toEqual(asRead);
      expect(await table.findOneBy({ id })).toEqual(stored);
    },
  );
});
