import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EntityNotFoundError,
  TenantContext,
  WorkOrderStatus,
  WorkRequest,
  WorkRequestCategory,
  WorkRequestStatus,
} from '@aiopsxpert/domain';
import type { CreateWorkRequestRequest } from '@aiopsxpert/api-contracts';
import { WorkRequestService } from './work-request.service';

const TENANT_ID = 'tenant-a';
const OTHER_TENANT_ID = 'tenant-b';
const PUBLIC_TOKEN = 'token-of-tenant-a';

const SITE_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const ASSET_ID = 'aaaaaaaa-0000-4000-8000-000000000002';
const SITE_OF_OTHER_TENANT = 'bbbbbbbb-0000-4000-8000-000000000001';
const ASSET_OF_OTHER_TENANT = 'bbbbbbbb-0000-4000-8000-000000000002';
// The database takes ids without a uuid version, such as those of the demo data.
const DEMO_SITE_ID = '11100001-0000-0000-0000-000000000100';
const DEMO_ASSET_ID = '11100001-0000-0000-0000-000000000200';
const UNKNOWN_ID = 'cccccccc-0000-4000-8000-000000000003';

/**
 * Like the database: finds a row only in the tenant that owns it, whatever the case of its id.
 * Fails for an id that is not a uuid.
 */
function lookUpIn(rows: { id: string; tenantId: string }[]) {
  return async (tenantId: string, id: string) => {
    if (id.length !== UNKNOWN_ID.length) throw new Error('invalid input syntax for type uuid');
    return rows.find((row) => row.tenantId === tenantId && row.id === id.toLowerCase()) ?? null;
  };
}

const createRequest = vi.fn(async (request: WorkRequest) => request);
const findRequest = vi.fn();
const findByAsset = vi.fn(async () => [{ id: 'open-work-order', status: WorkOrderStatus.Created }]);
const saveWorkOrder = vi.fn(async (workOrder: object) => workOrder);
const saveWorkOrderAsset = vi.fn();
const publish = vi.fn();
const sendEmail = vi.fn();

function serviceFor(signedInTenantId: string): WorkRequestService {
  const doubles = {
    workRequests: {
      create: createRequest,
      findById: findRequest,
      updateStatus: vi.fn(),
      setConvertedWorkOrder: vi.fn(),
    },
    workOrders: {
      findByAsset,
      saveWorkOrder,
      saveWorkOrderAsset,
    },
    tenantConfigs: {
      findAll: async () => [{ tenantId: TENANT_ID, publicAccessToken: PUBLIC_TOKEN, contactEmail: 'contact@example.com' }],
    },
    sites: {
      findById: lookUpIn([
        { id: SITE_ID, tenantId: TENANT_ID },
        { id: DEMO_SITE_ID, tenantId: TENANT_ID },
        { id: SITE_OF_OTHER_TENANT, tenantId: OTHER_TENANT_ID },
      ]),
    },
    assets: {
      findById: lookUpIn([
        { id: ASSET_ID, tenantId: TENANT_ID },
        { id: DEMO_ASSET_ID, tenantId: TENANT_ID },
        { id: ASSET_OF_OTHER_TENANT, tenantId: OTHER_TENANT_ID },
      ]),
    },
  };
  // Built this way because the doubles hold only the methods that creating and converting need. The compiler does not check it:
  // keep the order of the constructor.
  return Reflect.construct(WorkRequestService, [
    doubles.workRequests,
    doubles.workOrders,
    { publish },
    doubles.tenantConfigs,
    { sendEmail },
    doubles.sites,
    doubles.assets,
    new TenantContext(signedInTenantId),
  ]);
}

function requestWith(siteAndAsset: { siteId: string; assetId?: string }): CreateWorkRequestRequest {
  return {
    title: 'Oil leak',
    description: 'Oil under the press',
    requestedBy: 'Operator',
    priority: 'high',
    category: WorkRequestCategory.Mechanical,
    ...siteAndAsset,
  };
}

const ROUTES = [
  { route: 'signed in', create: (body: CreateWorkRequestRequest) => serviceFor(TENANT_ID).create(body) },
  {
    // The context holds another tenant, because on the public route only the token decides.
    route: 'public',
    create: (body: CreateWorkRequestRequest) => serviceFor(OTHER_TENANT_ID).createPublic(body, PUBLIC_TOKEN),
  },
];

const REFUSED_REQUESTS = [
  { field: 'site', siteAndAsset: { siteId: UNKNOWN_ID, assetId: ASSET_ID }, error: ['Site', UNKNOWN_ID] },
  {
    field: 'site of another tenant',
    siteAndAsset: { siteId: SITE_OF_OTHER_TENANT, assetId: ASSET_ID },
    error: ['Site', SITE_OF_OTHER_TENANT],
  },
  { field: 'site id that is not a uuid', siteAndAsset: { siteId: 'site-1', assetId: ASSET_ID }, error: ['Site', 'site-1'] },
  { field: 'asset', siteAndAsset: { siteId: SITE_ID, assetId: UNKNOWN_ID }, error: ['Asset', UNKNOWN_ID] },
  {
    field: 'asset of another tenant',
    siteAndAsset: { siteId: SITE_ID, assetId: ASSET_OF_OTHER_TENANT },
    error: ['Asset', ASSET_OF_OTHER_TENANT],
  },
  { field: 'asset id that is not a uuid', siteAndAsset: { siteId: SITE_ID, assetId: 'asset-1' }, error: ['Asset', 'asset-1'] },
  { field: 'empty asset id', siteAndAsset: { siteId: SITE_ID, assetId: '' }, error: ['Asset', ''] },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each(ROUTES)('WorkRequestService, $route', ({ route, create }) => {
  it.each(REFUSED_REQUESTS)(
    `#439 TC1 an unknown $field is refused before anything is stored: ${route}`,
    async ({ siteAndAsset, error: [entity, id] }) => {
      await expect(create(requestWith(siteAndAsset))).rejects.toThrow(new EntityNotFoundError(entity, id));

      expect(findByAsset).not.toHaveBeenCalled();
      expect(createRequest).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it.each([{ assetId: ASSET_ID }, { assetId: undefined }])(
    `#439 TC2 a request keeps its site and asset: ${route}, asset $assetId`,
    async ({ assetId }) => {
      await create(requestWith({ siteId: SITE_ID, assetId }));

      expect(createRequest.mock.calls[0][0]).toMatchObject({ tenantId: TENANT_ID, siteId: SITE_ID, assetId });
    },
  );
});

describe('WorkRequestService.create, ids', () => {
  it.each([
    {
      case: 'an id without a uuid version',
      sent: { siteId: DEMO_SITE_ID, assetId: DEMO_ASSET_ID },
      stored: { siteId: DEMO_SITE_ID, assetId: DEMO_ASSET_ID },
    },
    {
      case: 'an id in capital letters',
      sent: { siteId: SITE_ID.toUpperCase(), assetId: ASSET_ID.toUpperCase() },
      stored: { siteId: SITE_ID, assetId: ASSET_ID },
    },
  ])('#485 TC1 a site is found by $case', async ({ sent, stored }) => {
    await serviceFor(TENANT_ID).create(requestWith(sent));

    expect(createRequest.mock.calls[0][0]).toMatchObject(stored);
    expect(findByAsset).toHaveBeenCalledWith(TENANT_ID, stored.assetId);
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ payload: expect.objectContaining({ assetId: stored.assetId }) }),
    );
  });

  it.each([
    { field: 'site', siteAndAsset: { siteId: 'site-1' }, error: ['Site', 'site-1'] },
    { field: 'asset', siteAndAsset: { siteId: SITE_ID, assetId: 'asset-1' }, error: ['Asset', 'asset-1'] },
  ])('#485 TC2 a value that is no uuid is not looked up: $field', async ({ siteAndAsset, error: [entity, id] }) => {
    const refused = serviceFor(TENANT_ID).create(requestWith(siteAndAsset));

    // The look-up would fail with an error of the database.
    await expect(refused).rejects.toThrow(new EntityNotFoundError(entity, id));
  });
});

describe('WorkRequestService.convertToWorkOrder', () => {
  it('#439 TC3 the work order gets the site of its request', async () => {
    findRequest.mockResolvedValue({
      id: 'request-1',
      tenantId: TENANT_ID,
      status: WorkRequestStatus.Submitted,
      priority: 'high',
      siteId: SITE_ID,
      assetId: ASSET_ID,
    });

    const workOrder = await serviceFor(TENANT_ID).convertToWorkOrder('request-1', 'user-1');

    expect(workOrder).toMatchObject({ tenantId: TENANT_ID, siteId: SITE_ID });
    expect(saveWorkOrderAsset).toHaveBeenCalledWith(expect.objectContaining({ workOrderId: workOrder.id, assetId: ASSET_ID }));
  });
});
