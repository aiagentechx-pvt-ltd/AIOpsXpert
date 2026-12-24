import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AuditJobRun, ContractCreditModel, ContractCreditTrigger, CreateContractCreditEventInput } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmAuditJobRunRepository } from './typeorm-audit-job-run.repository';
import { TypeOrmContractCreditEventRepository } from './typeorm-contract-credit-event.repository';
import { AuditJobRunEntity } from '../entities/audit-job-run.entity';
import { ContractCreditEventEntity } from '../entities/contract.entity';

describe('Tenant Isolation Integration (Contract credits and job runs)', () => {
  // tenantId, contractId, assetId and workOrderId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same contract, asset and work order ids, so only the tenant filter can keep B's rows out.
  const SHARED_CONTRACT_ID = uuidv4();
  const SHARED_ASSET_ID = uuidv4();
  const SHARED_WORK_ORDER_ID = uuidv4();
  const CREDIT_OF_A = 1500.25;
  const CREDIT_OF_B = 900.5;
  const BREACH_STARTED_AT = new Date('2026-12-21T06:00:00Z');
  const JOB_RAN_AT = new Date('2026-12-21T00:15:00Z');
  const MONTH_START = new Date('2026-12-01T00:00:00Z');
  const MONTH_END = new Date('2026-12-31T23:59:59Z');
  // Unique per run: job runs carry no tenant here, so the queue name is what cleanup finds them by.
  const CRON_QUEUE = `cron-${uuidv4()}`;

  let creditRepo: TypeOrmContractCreditEventRepository;
  let jobRunRepo: TypeOrmAuditJobRunRepository;

  function creditFor(tenantId: string, creditAmount: number): CreateContractCreditEventInput {
    return {
      tenantId,
      contractId: SHARED_CONTRACT_ID,
      assetId: SHARED_ASSET_ID,
      workOrderId: SHARED_WORK_ORDER_ID,
      trigger: ContractCreditTrigger.SlaBreached,
      breachStartedAt: BREACH_STARTED_AT,
      breachMinutes: 90,
      creditModel: ContractCreditModel.FixedPerBreach,
      creditAmount,
      currencyCode: 'INR',
      computationVersion: 1,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    creditRepo = new TypeOrmContractCreditEventRepository(AppDataSource.getRepository(ContractCreditEventEntity));
    jobRunRepo = new TypeOrmAuditJobRunRepository(AppDataSource.getRepository(AuditJobRunEntity));

    await creditRepo.create(creditFor(TENANT_A, CREDIT_OF_A));
    await creditRepo.create(creditFor(TENANT_B, CREDIT_OF_B));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(ContractCreditEventEntity).delete({ tenantId });
    }
    await AppDataSource.getRepository(AuditJobRunEntity).delete({ queue: CRON_QUEUE });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#28 TC3 tenant A's contract credits exclude tenant B", async () => {
    const creditsOnContractForA = await creditRepo.listByContract(TENANT_A, SHARED_CONTRACT_ID);
    const creditsOnAssetForA = await creditRepo.listByAsset(TENANT_A, SHARED_ASSET_ID);
    const earnedThisMonthByA = await creditRepo.sumEarnedInWindow(
      TENANT_A,
      SHARED_CONTRACT_ID,
      MONTH_START,
      MONTH_END,
    );
    // Asked from both tenants: one fixed row order cannot satisfy both without the tenant filter.
    const workOrderCreditForA = await creditRepo.findOpenForWorkOrder(TENANT_A, SHARED_CONTRACT_ID, SHARED_WORK_ORDER_ID);
    const workOrderCreditForB = await creditRepo.findOpenForWorkOrder(TENANT_B, SHARED_CONTRACT_ID, SHARED_WORK_ORDER_ID);

    expect(creditsOnContractForA.map((credit) => credit.tenantId)).toEqual([TENANT_A]);
    expect(creditsOnAssetForA.map((credit) => credit.tenantId)).toEqual([TENANT_A]);
    expect(earnedThisMonthByA).toBe(CREDIT_OF_A);
    expect(workOrderCreditForA?.tenantId).toBe(TENANT_A);
    expect(workOrderCreditForB?.tenantId).toBe(TENANT_B);
  });

  it('#28 TC3 one credit per contract and work order per tenant', async () => {
    // beforeAll stored a credit for the same contract and work order in both tenants, so that is allowed.
    await expect(creditRepo.create(creditFor(TENANT_A, CREDIT_OF_A))).rejects.toThrow(
      /IDX_contract_credit_event_workorder_unique/,
    );
  });

  it('#28 TC1 a job run without a tenant is recorded once however often the mirror runs', async () => {
    const cronJobRun: AuditJobRun = {
      id: '', // saveMany ignores it; the database generates the id.
      tenantId: null,
      jobId: 'cron-job-1',
      queue: CRON_QUEUE,
      jobName: 'audit.mirror',
      status: 'completed',
      startedAt: JOB_RAN_AT,
      finishedAt: JOB_RAN_AT,
      durationMs: 0,
      attempts: 1,
    };

    await jobRunRepo.saveMany([cronJobRun]);
    await jobRunRepo.saveMany([cronJobRun]);
    const recordedRuns = await jobRunRepo.findByQueueAndDateRange(CRON_QUEUE, MONTH_START, MONTH_END);

    expect(recordedRuns).toHaveLength(1);
    expect(recordedRuns[0].tenantId).toBeNull();
  });
});
