import {
  AssetClient,
  AssetCategoryClient,
  SiteClient,
  WorkOrderClient,
  WorkforceClient,
  AutomationClient,
  ProcedureClient,
  OeeClient,
  DashboardClient,
  BreakdownControlCenterClient,
  EscalationClient,
  InventoryClient,
  ProcurementClient,
  InvoiceClient,
  PaymentClient,
  PayoutClient,
  CalibrationClient,
  BreakdownSlaClient,
  AuditClient,
  BillingClient,
  ApiKeyClient,
  AiSettingsClient,
  ReportClient,
  AdminClient,
  WorkRequestClient,
  TemplateClient,
  FieldServiceClient,
  IotClient,
  TenantClient,
  ContractCreditClient,
  WarehouseClient,
  CalendarClient,
  FinancialClient,
  PmClient,
  BreakdownReasonClient,
} from '@aiopsxpert/api-client';

import { PUBLIC_CONFIG } from './public-config';

const API_BASE_URL = PUBLIC_CONFIG.apiBaseUrl;

export const assetClient = new AssetClient(API_BASE_URL);
export const categoryClient = new AssetCategoryClient(API_BASE_URL);
export const siteClient = new SiteClient(API_BASE_URL);
export const woClient = new WorkOrderClient(API_BASE_URL);
export const workforceClient = new WorkforceClient(API_BASE_URL);
export const automationClient = new AutomationClient(API_BASE_URL);
export const procedureClient = new ProcedureClient(API_BASE_URL);
export const oeeClient = new OeeClient(API_BASE_URL);
export const dashboardClient = new DashboardClient(API_BASE_URL);
export const breakdownControlCenterClient = new BreakdownControlCenterClient(API_BASE_URL);
export const escalationClient = new EscalationClient(API_BASE_URL);
export const inventoryClient = new InventoryClient(API_BASE_URL);
export const procurementClient = new ProcurementClient(API_BASE_URL);
export const invoiceClient = new InvoiceClient(API_BASE_URL);
export const paymentClient = new PaymentClient(API_BASE_URL);
export const payoutClient = new PayoutClient(API_BASE_URL);
export const calibrationClient = new CalibrationClient(API_BASE_URL);
export const breakdownSlaClient = new BreakdownSlaClient(API_BASE_URL);
export const auditClient = new AuditClient(API_BASE_URL);
export const billingClient = new BillingClient(API_BASE_URL);
export const apiKeyClient = new ApiKeyClient(API_BASE_URL);
export const aiSettingsClient = new AiSettingsClient(API_BASE_URL);
export const reportClient = new ReportClient(API_BASE_URL);
export const adminClient = new AdminClient(API_BASE_URL);
export const workRequestClient = new WorkRequestClient(API_BASE_URL);
export const templateClient = new TemplateClient(API_BASE_URL);
export const fieldServiceClient = new FieldServiceClient(API_BASE_URL);
export const iotClient = new IotClient(API_BASE_URL);
export const tenantClient = new TenantClient(API_BASE_URL);
export const contractCreditClient = new ContractCreditClient(API_BASE_URL);
export const warehouseClient = new WarehouseClient(API_BASE_URL);
export const calendarClient = new CalendarClient(API_BASE_URL);
export const financialClient = new FinancialClient(API_BASE_URL);
export const pmClient = new PmClient(API_BASE_URL);
export const breakdownReasonClient = new BreakdownReasonClient(API_BASE_URL);

const ALL_CLIENTS = [
  assetClient,
  categoryClient,
  siteClient,
  woClient,
  workforceClient,
  automationClient,
  procedureClient,
  oeeClient,
  dashboardClient,
  escalationClient,
  breakdownControlCenterClient,
  inventoryClient,
  procurementClient,
  invoiceClient,
  paymentClient,
  payoutClient,
  calibrationClient,
  breakdownSlaClient,
  auditClient,
  billingClient,
  apiKeyClient,
  aiSettingsClient,
  reportClient,
  adminClient,
  workRequestClient,
  templateClient,
  fieldServiceClient,
  iotClient,
  tenantClient,
  contractCreditClient,
  warehouseClient,
  calendarClient,
  financialClient,
  pmClient,
  breakdownReasonClient,
];

/** Call once after IAM login to inject auth into all shared clients. */
export function setWebAuth(tenantId: string, token: string): void {
  ALL_CLIENTS.forEach((c) => {
    c.setTenantId(tenantId);
    c.setAuthToken(token);
  });
}

/** Call at sign-out: removes the tenant and the token from all shared clients. */
export function clearWebAuth(): void {
  ALL_CLIENTS.forEach((c) => {
    c.setTenantId('');
    c.setAuthToken(undefined);
  });
}

// Dev-only: seed auth from env vars so pages render without a full IAM login flow.
if (process.env.NEXT_PUBLIC_DEV_TENANT_ID) {
  ALL_CLIENTS.forEach((c) => c.setTenantId(process.env.NEXT_PUBLIC_DEV_TENANT_ID!));
}
if (process.env.NEXT_PUBLIC_DEV_AUTH_TOKEN) {
  ALL_CLIENTS.forEach((c) => c.setAuthToken(process.env.NEXT_PUBLIC_DEV_AUTH_TOKEN!));
}
