import 'reflect-metadata';
import { INestApplication, Inject, Module, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { NestFactory, Reflector } from '@nestjs/core';
import {
  SITE_REPOSITORY,
  TASK_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
  TaskRepository,
  TenantConfig,
  TenantConfigRepository,
  TenantContext,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
} from '@aiopsxpert/domain';
import { GpsEngine } from '@aiopsxpert/gps';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { GpsValidationGuard } from '../field-service/gps-validation.guard';
import { WorkOrderController } from './work-order.controller';
import { WorkOrderService } from './work-order.service';

const UNKNOWN_ID = '7b1e2c3d-0000-4000-8000-000000000001';
const GPS_HEADERS = { 'x-gps-lat': '17.68', 'x-gps-lng': '83.21', 'x-gps-accuracy': '5' };

const tenantContext = TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1' });
const findWorkOrder = vi.fn();
const findTask = vi.fn();

// Partial<> keeps the methods type-checked; the routes under test never reach the ones left out.
const workOrders: Partial<WorkOrderRepository> = { findById: findWorkOrder };
const tasks: Partial<TaskRepository> = { findTaskById: findTask };
const geofenceOn: Partial<TenantConfig> = { enforceGpsGeofence: true };
const tenantConfigs: Partial<TenantConfigRepository> = {
  findByTenantId: async () => geofenceOn as TenantConfig,
};

function createService(): WorkOrderService {
  const unused = Object.create(null);
  return new WorkOrderService(
    workOrders as WorkOrderRepository, unused, unused, unused, unused, tasks as TaskRepository, unused, unused, unused, unused,
    unused, unused, unused, unused, unused, unused, unused, unused, tenantContext,
  );
}

// The test compiler leaves out the types Nest needs to inject these, so they are named here.
// The number is the parameter's position in the constructor.
Inject(WorkOrderService)(WorkOrderController, undefined, 0);
Inject(Reflector)(GpsValidationGuard, undefined, 0);
Inject(TenantContext)(GpsValidationGuard, undefined, 5);
Inject(GpsEngine)(GpsValidationGuard, undefined, 6);

@Module({
  controllers: [WorkOrderController],
  providers: [
    { provide: WorkOrderService, useFactory: createService },
    // What the real GPS guard needs. It looks the task up only when the tenant enforces the geofence.
    { provide: TENANT_CONFIG_REPOSITORY, useValue: tenantConfigs },
    { provide: WORK_ORDER_REPOSITORY, useValue: workOrders },
    { provide: SITE_REPOSITORY, useValue: {} },
    { provide: TASK_REPOSITORY, useValue: tasks },
    { provide: TenantContext, useValue: tenantContext },
    GpsEngine,
  ],
})
class WorkOrderRoutesModule {}

/** Every controller route with an id in its path, read from the controller so that a new route is tested too. */
function routesWithAnId() {
  return Object.getOwnPropertyNames(WorkOrderController.prototype)
    .map((name) => Object.getOwnPropertyDescriptor(WorkOrderController.prototype, name)?.value)
    .filter((handler) => Reflect.hasMetadata(PATH_METADATA, handler))
    .map((handler) => ({
      method: RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)],
      path: String(Reflect.getMetadata(PATH_METADATA, handler)),
    }))
    .map((route) => ({ ...route, parameter: /:(id|taskId|assetId)\b/.exec(route.path)?.[1] ?? '' }))
    .filter((route) => route.parameter !== '');
}

describe('Ids in the work-order and task paths', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(WorkOrderRoutesModule, { logger: false });
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    findWorkOrder.mockResolvedValue(null);
    findTask.mockResolvedValue(null);
  });

  it.each(routesWithAnId())('#140 TC1 a malformed id is rejected with 400: $method $path', async ({ method, path, parameter }) => {
    const malformedPath = path.replace(`:${parameter}`, 'not-a-uuid');
    const response = await fetch(`${baseUrl}/${malformedPath}`, { method, headers: GPS_HEADERS });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      success: false,
      intlCode: 'ERROR_VALIDATION',
      error: { message: `${parameter} must be a uuid` },
    });
    expect(findWorkOrder).not.toHaveBeenCalled();
    expect(findTask).not.toHaveBeenCalled();
  });

  it('#140 TC2 an unknown work-order id returns 404', async () => {
    const response = await fetch(`${baseUrl}/work-orders/${UNKNOWN_ID}`);

    expect(response.status).toBe(404);
    expect(findWorkOrder).toHaveBeenCalledWith('tenant-a', UNKNOWN_ID);
  });
});
