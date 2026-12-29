import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import { ReportDefinition, ReportType, TenantContext } from '@aiopsxpert/domain';
import { CreateReportDefinitionRequest } from '@aiopsxpert/api-contracts';
import { ReportService } from './report.service';

describe('ReportService', () => {
  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const request: CreateReportDefinitionRequest = {
    name: 'Repair times',
    type: ReportType.PreBuilt,
    config: { metric: 'mttr' },
    createdBy: 'user-1',
  };

  function setUp() {
    const create = vi.fn(async (definition: ReportDefinition) => definition);
    const service = new ReportService(
      stub({ create }),
      stub() /* woRepo */,
      stub() /* downtimeRepo */,
      stub() /* assetRepo */,
      stub() /* categoryRepo */,
      stub() /* siteRepo */,
      stub() /* pmScheduleRepo */,
      stub() /* pmExecLogRepo */,
      stub() /* calibrationRecordRepo */,
      stub() /* esignRepo */,
      stub() /* procedureRepo */,
      new TenantContext('tenant-a'),
    );
    return { service, create };
  }

  it('#319 TC1 a new report definition is saved with a plain uuid', async () => {
    const { service, create } = setUp();

    await service.createDefinition(request);

    const [saved] = create.mock.calls[0];
    expect(isUuid(saved.id)).toBe(true);
    expect(saved).toMatchObject({ name: 'Repair times', type: ReportType.PreBuilt, createdBy: 'user-1' });
  });

  it('#319 TC2 a new report definition is saved in the signed-in tenant, whatever the request names', async () => {
    const { service, create } = setUp();

    await service.createDefinition({ ...request, tenantId: 'tenant-b' });

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 'tenant-a' }));
  });
});
