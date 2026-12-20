import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { EhsIncidentSeverity, EhsIncidentStatus } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmEhsIncidentReportRepository } from './typeorm-ehs.repository';
import { EhsIncidentReportEntity } from '../entities/ehs-incident-report.entity';

describe('Enum columns keep working once they name the database enum type (#24)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT = uuidv4();

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  afterAll(async () => {
    await AppDataSource.getRepository(EhsIncidentReportEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#24 TC2 an EHS incident's severity and status survive a repository round trip", async () => {
    const incidentRepo = new TypeOrmEhsIncidentReportRepository(
      AppDataSource.getRepository(EhsIncidentReportEntity),
    );
    const saved = await incidentRepo.save({
      id: uuidv4(),
      tenantId: TENANT,
      title: 'Hand caught in the conveyor guard',
      description: 'Operator reached past the guard to clear a jam.',
      severity: EhsIncidentSeverity.Major,
      status: EhsIncidentStatus.Investigating,
      incidentAt: new Date('2026-12-20T06:30:00Z'),
      involvedPersonIds: [],
      affectedAssetIds: [],
      photoUrls: [],
      reportedById: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const found = await incidentRepo.findById(TENANT, saved.id);

    expect(found?.severity).toBe(EhsIncidentSeverity.Major);
    expect(found?.status).toBe(EhsIncidentStatus.Investigating);
  });
});
