/**
 * Core shared domain interfaces and enums to avoid circular dependencies.
 */

export interface TenantScoped {
  tenantId: string;
}

export type JsonValue = string | number | boolean | null | Date | JsonValue[] | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export interface Versioned {
  version: number;
}

// ===== ENUMS (ALPHABETICAL) =====

export enum ApiKeyScope {
  ReadOnly = 'read_only',
  ReadWrite = 'read_write',
  Admin = 'admin',
}

export enum AssetOwnership {
  Owned = 'owned',
  Rented = 'rented',
  Leased = 'leased',
  Franchised = 'franchised',
  Amc = 'amc',
}

export enum AssetStatus {
  Grn = 'grn',
  Active = 'active',
  Maintenance = 'maintenance',
  Disposed = 'disposed',
  Decommissioned = 'decommissioned',
}

export enum AssetTransferStatus {
  Initiated = 'initiated',
  InTransit = 'in_transit',
  Received = 'received',
  Cancelled = 'cancelled',
}

export enum AssetType {
  Machine = 'machine',
  Vehicle = 'vehicle',
  Equipment = 'equipment',
  Facility = 'facility',
  Infrastructure = 'infrastructure',
  Instrument = 'instrument',
  Furniture = 'furniture',
  General = 'general',
}

export enum AssignmentStatus {
  Assigned = 'assigned',
  InProgress = 'in_progress',
  Paused = 'paused',
  Completed = 'completed',
  Reassigned = 'reassigned',
}

export enum AssignmentStrategyType {
  SkillMatch = 'skill_match',
  LeastLoaded = 'least_loaded',
  RoundRobin = 'round_robin',
  NearestGps = 'nearest_gps',
  ManualOnly = 'manual_only',
  Fifo = 'fifo',
}

export enum AutomationActionType {
  AutoAssign = 'auto_assign',
  Notify = 'notify',
  CreateWo = 'create_wo',
  UpdatePriority = 'update_priority',
  AddComment = 'add_comment',
}

export enum AutomationTriggerEvent {
  WoCreated = 'wo_created',
  WoCompleted = 'wo_completed',
  SlaWarning = 'sla_warning',
  SlaBreach = 'sla_breach',
  PmDue = 'pm_due',
  CalibrationDue = 'calibration_due',
  LowStock = 'low_stock',
  AssetStatusChanged = 'asset_status_changed',
  RequestSubmitted = 'request_submitted',
  IotThresholdBreach = 'iot_threshold_breach',
}

export enum ContractCoverageType {
  Full = 'full',
  PartsOnly = 'parts_only',
  LaborOnly = 'labor_only',
  PartsAndLabor = 'parts_and_labor',
}

/**
 * How a contract converts a vendor SLA breach into a credit owed to the tenant.
 * See docs/architecture/contract-credit-engine.md.
 */
export enum ContractCreditModel {
  None = 'none',
  ProRataHours = 'pro_rata_hours',
  DailyCreditAmount = 'daily_credit_amount',
  PercentOfMonthly = 'percent_of_monthly',
  FixedPerBreach = 'fixed_per_breach',
}

/** Lifecycle status of a ContractCreditEvent row. */
export enum ContractCreditStatus {
  Earned = 'earned',
  Claimed = 'claimed',
  AppliedToInvoice = 'applied_to_invoice',
  Disputed = 'disputed',
  Void = 'void',
}

/** What triggered a credit event. */
export enum ContractCreditTrigger {
  SlaBreached = 'sla_breached',
  DowntimeExtended = 'downtime_extended',
  Manual = 'manual',
}

export enum DataImportStatus {
  Pending = 'pending',
  Validating = 'validating',
  Previewing = 'previewing',
  Importing = 'importing',
  Completed = 'completed',
  Failed = 'failed',
  RolledBack = 'rolled_back',
}

export enum DesignationTier {
  Field = 'field',
  Senior = 'senior',
  Management = 'management',
  Support = 'support',
}

export enum DowntimeCauseCategory {
  Breakdown = 'breakdown',
  PlannedMaintenance = 'planned_maintenance',
  WaitingForParts = 'waiting_for_parts',
  External = 'external',
  Calibration = 'calibration',
  Unknown = 'unknown',
}

export enum DowntimeReason {
  Breakdown = 'breakdown',
  Changeover = 'changeover',
  MaterialShortage = 'material_shortage',
  PlannedMaintenance = 'planned_maintenance',
  NoOperator = 'no_operator',
}

export enum EdgeSyncStatus {
  Pending = 'pending',
  Synced = 'synced',
  Conflict = 'conflict',
  Failed = 'failed',
}

export enum EscalationActionType {
  NotifySupervisor = 'notify_supervisor',
  NotifyPlantManager = 'notify_plant_manager',
  Reassign = 'reassign',
  AutoCreateWo = 'auto_create_wo',
}

export enum EscalationTriggerCondition {
  TaskNotStarted = 'task_not_started',
  TaskNotCompleted = 'task_not_completed',
  SlaBreach = 'sla_breach',
}

export enum FeedbackType {
  Feedback = 'feedback',
  Nps = 'nps',
  TaskSurvey = 'task_survey',
}

export enum IndustryType {
  Pharma = 'pharma',
  Automotive = 'automotive',
  Textile = 'textile',
  FoodProcessing = 'food_processing',
  Hotel = 'hotel',
  Hospital = 'hospital',
  FacilityManagement = 'facility_management',
  Logistics = 'logistics',
  General = 'general',
}

export enum InspectionStatus {
  Pending = 'pending',
  Passed = 'passed',
  Failed = 'failed',
}

export enum IntegrationAuthType {
  ApiKey = 'api_key',
  OAuth2 = 'oauth2',
  SAML = 'saml',
  Certificate = 'certificate',
  None = 'none',
}

export enum IntegrationProtocol {
  Rest = 'REST',
  Webhook = 'webhook',
  Mqtt = 'MQTT',
  File = 'file',
}

export enum IntegrationStatus {
  Pending = 'pending',
  Processing = 'processing',
  Success = 'success',
  Failure = 'failure',
  Retrying = 'retrying',
}

export enum IntervalType {
  Days = 'days',
  Hours = 'hours',
  Cycles = 'cycles',
  UsageCount = 'usage_count',
  OdometerKm = 'odometer_km',
  OdometerMiles = 'odometer_miles',
  RuntimeHours = 'runtime_hours',
}

export enum NotificationChannel {
  Push = 'push',
  InApp = 'in_app',
  Email = 'email',
  Sms = 'sms',
  Whatsapp = 'whatsapp',
}

export enum NotificationStatus {
  Pending = 'pending',
  Sent = 'sent',
  Delivered = 'delivered',
  Failed = 'failed',
  Read = 'read',
}

export enum NotificationType {
  SlaWarning = 'sla_warning',
  SlaBreach = 'sla_breach',
  Assignment = 'assignment',
  Reassignment = 'reassignment',
  WoCompleted = 'wo_completed',
  WoApproved = 'wo_approved',
  CalibrationDue = 'calibration_due',
  PmDue = 'pm_due',
  LowStock = 'low_stock',
  Geofence = 'geofence',
  Transfer = 'transfer',
  RequestStatus = 'request_status',
  WorkOrderCreated = 'work_order_created',
}

export enum PmCategory {
  Electrical = 'electrical',
  Mechanical = 'mechanical',
  Hvac = 'hvac',
  Calibration = 'calibration',
  Safety = 'safety',
  Facility = 'facility',
  General = 'general',
}

export enum PmScheduleStatus {
  Draft = 'draft',
  Active = 'active',
  Inactive = 'inactive',
  Archived = 'archived',
}

export enum ProcedureCategory {
  Safety = 'safety',
  Maintenance = 'maintenance',
  Inspection = 'inspection',
  Calibration = 'calibration',
  General = 'general',
}

export enum ProcedureStatus {
  Draft = 'draft',
  Published = 'published',
  Archived = 'archived',
}

export enum PurchaseOrderStatus {
  Draft = 'draft',
  Submitted = 'submitted',
  Approved = 'approved',
  Received = 'received',
  Cancelled = 'cancelled',
}

export enum ReportFormat {
  Pdf = 'pdf',
  Csv = 'csv',
  Excel = 'excel',
}

export enum ReportSchedule {
  Daily = 'daily',
  Weekly = 'weekly',
  Monthly = 'monthly',
}

export enum ReportType {
  PreBuilt = 'pre_built',
  Custom = 'custom',
  BundledAuditPack = 'bundled_audit_pack',
}

export enum RoleType {
  Raiser = 'raiser',
  Executor = 'executor',
  Approver = 'approver',
  Planner = 'planner',
  Viewer = 'viewer',
  External = 'external',
}

export enum ServiceContractType {
  Warranty = 'warranty',
  Amc = 'amc',
  ExtendedWarranty = 'extended_warranty',
  Insurance = 'insurance',
  RentalService = 'rental_service',
}

export enum SiteType {
  Factory = 'factory',
  Office = 'office',
  Hotel = 'hotel',
  Hospital = 'hospital',
  Field = 'field',
  Remote = 'remote',
  Retail = 'retail',
  Garage = 'garage',
  Depot = 'depot',
}

export enum StandardEventType {
  AssetCreated = 'AssetCreated',
  DowntimeDetected = 'DowntimeDetected',
  ShiftUpdated = 'ShiftUpdated',
  QcoPlanned = 'QCOPlanned',
  WorkOrderCreated = 'WorkOrderCreated',
  WorkOrderCompleted = 'WorkOrderCompleted',
  WorkOrderReopened = 'WorkOrderReopened',
  TaskCompleted = 'TaskCompleted',
  AssignmentPerformed = 'AssignmentPerformed',
  SlaBreached = 'SlaBreached',
  TaskEscalated = 'TaskEscalated',
  WorkOrderStatusChanged = 'WorkOrderStatusChanged',
  OeeThresholdBreached = 'OeeThresholdBreached',
  PredictiveRiskDetected = 'PredictiveRiskDetected',
  ContractCreditEarned = 'ContractCreditEarned',
  ContractCreditRecomputed = 'ContractCreditRecomputed',
  ContractCreditClaimed = 'ContractCreditClaimed',
  ContractCreditApplied = 'ContractCreditApplied',
  ContractCreditDisputed = 'ContractCreditDisputed',
  ContractCreditVoid = 'ContractCreditVoid',
}

export enum UserRole {
  Mechanic = 'mechanic',
  Electrician = 'electrician',
  Supervisor = 'supervisor',
  Admin = 'admin',
  Driver = 'driver',
  FleetMechanic = 'fleet_mechanic',
}

export enum WoTaskStatus {
  Assigned = 'assigned',
  WaitingForParts = 'waiting_for_parts',
  InProgress = 'in_progress',
  Paused = 'paused',
  UnableToFix = 'unable_to_fix',
  Completed = 'completed',
}

export enum WorkerSessionStatus {
  Active = 'active',
  Break = 'break',
  CheckedOut = 'checked_out',
}

export enum WorkOrderPriority {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical',
}

export enum WorkOrderStatus {
  Draft = 'draft',
  Created = 'created',
  Assigned = 'assigned',
  InProgress = 'in_progress',
  Paused = 'paused',
  Completed = 'completed',
  Approved = 'approved',
  Cancelled = 'cancelled',
  Reopened = 'reopened',
}

export enum WorkOrderType {
  Maintenance = 'maintenance',
  Breakdown = 'breakdown',
  Qco = 'qco',
  Predictive = 'predictive',
}

export enum WorkRequestCategory {
  Electrical = 'electrical',
  Plumbing = 'plumbing',
  Hvac = 'hvac',
  Mechanical = 'mechanical',
  Structural = 'structural',
  General = 'general',
}

export enum WorkRequestStatus {
  Submitted = 'submitted',
  Acknowledged = 'acknowledged',
  Converted = 'converted',
  Rejected = 'rejected',
  Closed = 'closed',
}

export enum SubscriptionTier {
  Free = 'free',
  Starter = 'starter',
  Growth = 'growth',
  Pro = 'pro',
  Enterprise = 'enterprise',
}

export enum PricingTier {
  Free = 'free',
  Starter = 'starter',
  Growth = 'growth',
  Pro = 'pro',
  Enterprise = 'enterprise',
}

export enum PartsIndentStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
  Issued = 'issued',
}

export enum DataImportEntityType {
  Asset = 'asset',
  AssetCategory = 'asset_category',
  User = 'user',
  SparePart = 'spare_part',
  MaintenanceSchedule = 'maintenance_schedule',
}

export enum OnboardingSteps {
  CompanyProfile = 'company_profile',
  IndustryConfig = 'industry_config',
  SiteSetup = 'site_setup',
  AssetImport = 'asset_import',
  TeamInvite = 'team_invite',
  Completed = 'completed',
}

// ===== INTERFACES =====

export interface ApiKey extends TenantScoped {
  id: string;
  name: string;
  keyHash: string;
  prefix: string;
  permissions: JsonObject;
  scope: ApiKeyScope;
  createdBy: string;
  createdAt: Date;
  lastUsedAt?: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface AssetCriticality {
  productionImpact: number;
  safetyImpact: number;
  redundancyFactor: number;
}

export interface Asset extends TenantScoped {
  id: string;
  name: string;
  categoryId: string;
  assetType: AssetType;
  serialNumber: string;
  siteId: string;
  parentAssetId?: string;
  status: AssetStatus;
  mobility: string;
  deployment: string;
  ownership: AssetOwnership;
  ownershipVendor?: string;
  ownershipContractRef?: string;
  ownershipStartDate?: Date;
  ownershipEndDate?: Date;
  currencyCode?: string;
  ownershipCostPerMonth?: number;
  grnReferenceId?: string;
  commissioningDate?: Date;
  installationDate?: Date;
  manufacturer?: string;
  model?: string;
  warrantyExpiry?: Date;
  requiresCalibration: boolean;
  calibrationStatus: string;
  nextCalibrationDate?: Date;
  gpsEnabled: boolean;
  latitude?: number;
  longitude?: number;
  qrCode?: string;
  nfcTag?: string;
  customAttributes?: JsonObject;
  isDeleted?: boolean;
  deletedAt?: Date;
  /**
   * `createdAt`, `updatedAt` and `version` are set by the database: filled on a read asset and on
   * the result of saving a new one, and ignored when saving. The result of saving an existing asset
   * again can lack them, because the database returns only what changed: read the asset again.
   */
  createdAt?: Date;
  updatedAt?: Date;
  version?: number;
}

export type AssetCategoryApprovalStatus = 'draft' | 'active' | 'restricted' | 'retired';

export interface AssetCategory extends TenantScoped {
  id: string;
  name: string;
  industryType: IndustryType;
  criticalityDefault: WorkOrderPriority;
  approvalStatus: AssetCategoryApprovalStatus;
  regulatoryApprovals: string[];
  approvedBy?: string;
  approvedAt?: Date;
}

export interface AssetCategorySkillRequirement extends TenantScoped {
  id: string;
  assetCategoryId: string;
  skillId: string;
  minProficiency: number;
  isMandatory: boolean;
}

export interface AssetRiskScore extends TenantScoped {
  [key: string]: JsonValue | Date | undefined;
  id: string;
  assetId: string;
  score: number;
  criticality: 'low' | 'medium' | 'high' | 'critical';
  factors: JsonObject;
  calculatedAt: Date;
  probabilityOfFailure: number;
  estimatedTimeUntilFailureHours?: number | null;
  criticalityScore: number;
  totalRiskScore: number;
  updatedAt: Date;
}

export interface AssetTransferLog extends TenantScoped {
  id: string;
  assetId: string;
  fromSiteId: string;
  toSiteId: string;
  transferredBy: string;
  transferredAt: Date;
  reason: string;
  status: AssetTransferStatus;
  receivedBy?: string;
  receivedAt?: Date;
  notes?: string;
}

export enum AssetDecisionType {
  Scrap = 'scrap',
  Refurbish = 'refurbish',
  Sell = 'sell',
  Donate = 'donate',
  Decommission = 'decommission',
}

export interface AssetDecision extends TenantScoped {
  id: string;
  assetId: string;
  decisionType: AssetDecisionType;
  rootCauseAnalysis: string;
  failureMode?: string;
  recommendations?: string;
  salvageValue?: number;
  disposalCost?: number;
  replacementAssetId?: string;
  workOrderId?: string;
  approvedBy?: string;
  approvedAt?: Date;
  createdBy: string;
  createdAt: Date;
}

export interface AssignmentLog extends TenantScoped {
  id: string;
  workOrderId: string;
  selectedUserId: string;
  loadScore: number;
  wasIdle: boolean;
  wasPreempted: boolean;
  previousTaskId?: string;
  decisionReason: string;
  timestamp: Date;
}

export interface AssignmentRule extends TenantScoped {
  id: string;
  name: string;
  priority: number;
  isActive: boolean;
  conditions: AssignmentRuleConditions;
  strategy: AssignmentRuleStrategy;
}

export interface AssignmentRuleConditions {
  siteIds?: string[];
  assetCategoryIds?: string[];
  workOrderTypes?: (WorkOrderType | string)[];
  workOrderPriorities?: (WorkOrderPriority | string)[];
}

export interface AssignmentRuleStrategy {
  type: AssignmentStrategyType;
  config?: JsonObject;
  requireAllMandatorySkills: boolean;
  preferHigherProficiency: boolean;
  allowCrossSkill: boolean;
  maxConcurrentTasks: number;
  autoAssign: boolean;
}

export interface AuditLog extends TenantScoped {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  changes: any;
  timestamp: Date;
  ipAddress?: string;
  userAgent?: string;
  metadata?: any;
  version?: number;
  /** Hash of the previous AuditLog row for the same (tenantId, entityType, entityId) scope. Null on the first record in a chain. */
  prevHash?: string | null;
  /** SHA-256 over canonical-JSON(prevHash || content). Set by AuditEngine.record(). */
  hash?: string;
}

export interface AutomationCondition {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'in' | 'contains';
  value: string | number | string[];
}

export interface AutomationAction {
  type: AutomationActionType;
  config: JsonObject;
}

export interface AutomationRule extends TenantScoped {
  id: string;
  name: string;
  isActive: boolean;
  triggerEvent: AutomationTriggerEvent;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  createdBy: string;
  createdAt: Date;
  executionCount: number;
  lastExecutedAt?: Date;
}

/** A tenant's controlled list entry for why a breakdown happened. */
export interface BreakdownReason extends TenantScoped, Versioned {
  id: string;
  /** Shown to users; unique per tenant, ignoring case. */
  name: string;
  /** Inactive reasons cannot be picked, but stay visible on breakdowns that already use them. */
  isActive: boolean;
}

/**
 * How fast a tenant expects breakdowns of one priority to be started and repaired.
 * A priority without a target is never past SLA.
 */
export interface BreakdownSlaTarget extends TenantScoped, Versioned {
  id: string;
  priority: WorkOrderPriority;
  /** Whole minutes from the work order's `createdAt` to its `startedAt`; greater than 0. */
  responseMinutes: number;
  /** Whole minutes from the work order's `startedAt` to its `completedAt`; greater than 0. */
  repairMinutes: number;
}

export interface BusinessCalendar extends TenantScoped {
  id: string;
  name: string;
  timezone: string;
  workDays: number[];
  workStartTime: string;
  workEndTime: string;
  is24x7: boolean;
}

export interface ChecklistTemplate extends TenantScoped {
  id: string;
  name: string;
  categoryId: string;
  operationType: WorkOrderType | 'patrol';
}

export interface DataImportJob extends TenantScoped {
  id: string;
  entityType: DataImportEntityType;
  fileName: string;
  status: DataImportStatus;
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors?: JsonObject;
  createdBy: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface DataMapping extends TenantScoped {
  id: string;
  integrationId: string;
  sourceField: string;
  targetField: string;
  transformationRule?: string;
}

export interface Designation extends TenantScoped {
  id: string;
  name: string;
  code: string;
  defaultRoleTypes: RoleType[];
  tier: DesignationTier;
  isActive: boolean;
}

export interface DowntimeRecord extends TenantScoped {
  id: string;
  assetId: string;
  workOrderId?: string;
  startedAt: Date;
  endedAt?: Date;
  durationMinutes?: number;
  causeCategory: DowntimeCauseCategory;
  reportedBy: string;
  reportedAt: Date;
  impactDescription?: string;
  isPlanned: boolean;
}

export interface EdgeEvent extends TenantScoped {
  id: string;
  deviceId: string;
  userId: string;
  eventType: string;
  payload: JsonObject;
  syncStatus: EdgeSyncStatus;
  version: number;
  createdAt: Date;
  syncedAt?: Date;
  conflictType?: string;
  conflictResolvedBy?: string;
  conflictResolution?: string;
  conflictingEventId?: string;
}

export interface ElectronicSignature extends TenantScoped {
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  reason: string;
  signatureHash: string;
  signedAt: Date;
  ipAddress?: string;
  version?: number;
}

export interface EscalationRule extends TenantScoped {
  id: string;
  name: string;
  triggerCondition: EscalationTriggerCondition;
  delayMinutes: number;
  priority?: string;
  escalationAction: EscalationActionType;
  notifyUserIds: string[];
  isActive: boolean;
}

export type IncidentStatus = 'triggered' | 'acknowledged' | 'dispatched' | 'contained' | 'resolved' | 'reviewed';

export interface Incident extends TenantScoped {
  id: string;
  title: string;
  description?: string;
  status: IncidentStatus;
  priority: WorkOrderPriority;
  commanderId?: string;
  affectedAssetIds: string[];
  linkedWorkOrderIds: string[];
  linkedEscalationRuleId?: string;
  stakeholderIds: string[];
  triggeredAt: Date;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;
  dispatchedAt?: Date;
  containedAt?: Date;
  resolvedAt?: Date;
  resolvedBy?: string;
  resolutionSummary?: string;
  reviewedAt?: Date;
  reviewedBy?: string;
  postIncidentNotes?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface EventBus {
  publish(input: PublishEventInput): Promise<IntegrationEvent>;
  subscribe(eventType: StandardEventType | string, handler: (event: IntegrationEvent) => Promise<void>): void;
}

export interface FeatureFlag extends TenantScoped {
  id: string;
  featureKey: string;
  isEnabled: boolean;
  enabledForPercentage: number;
  enabledForTenants: string[];
}

export interface GpsCoordinates {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: Date;
}

export interface Holiday extends TenantScoped {
  id: string;
  calendarId: string;
  date: Date;
  name: string;
  isHalfDay: boolean;
}

export interface Inspection extends TenantScoped {
  id: string;
  workOrderId: string;
  assetId?: string;
  inspectorId: string;
  inspectedAt: Date;
  status: InspectionStatus;
  items: InspectionItem[];
  notes?: string;
  remarks?: string;
}

export interface InspectionItem extends TenantScoped {
  id: string;
  inspectionId: string;
  name: string;
  status: InspectionStatus;
}

export interface Integration extends TenantScoped {
  id: string;
  systemName: string;
  type: 'inbound' | 'outbound';
  protocol: IntegrationProtocol;
  authType: IntegrationAuthType;
  config: JsonObject;
  isActive: boolean;
}

export interface IntegrationEvent extends TenantScoped {
  id: string;
  eventType: StandardEventType | string;
  sourceSystem: string;
  payload: JsonObject;
  correlationId: string;
  createdAt: Date;
  processedAt?: Date;
  status: IntegrationStatus;
  requestId?: string;
  traceId?: string;
  apiVersion?: string;
  eventVersion?: string;
  connectorVersion?: string;
}

export interface IntegrationLog extends TenantScoped {
  id: string;
  integrationId: string;
  eventType: string;
  payload: JsonObject;
  status: IntegrationStatus;
  errorMessage?: string;
  retryCount: number;
  timestamp: Date;
}

export interface MachineProfile extends TenantScoped {
  id: string;
  assetId: string;
  machineType: string;
  powerRatingKw?: number;
  voltage?: number;
  operatingPressure?: number;
  maxRpm?: number;
  operatingTemperatureRange?: string;
  runtimeHoursTotal?: number;
  lastServiceRuntimeHours?: number;
  nextServiceRuntimeHours?: number;
  safetyClass?: string;
  requiresLockoutTagout: boolean;
}

/** Medical device risk classes per CDSCO India / EU MDR / FDA. */
export type MedicalDeviceRiskClass = 'I' | 'IIa' | 'IIb' | 'III';

/**
 * Extension profile for medical / biomedical equipment (hospital vertical).
 * Stored in `medical_equipment_profile` — separate table following the
 * VehicleProfile / MachineProfile extension-profile pattern.
 *
 * Key healthcare-specific fields:
 *  - `rfidTag` / `nfcTag`: feeds the unified asset-scan service (Phase 2)
 *  - `riskClass`: gates AEM eligibility, calibration interval policy, and NABH audit scope
 *  - `aemEligible`: set by Clinical Engineer based on AAAHC/TJC/NABH risk assessment
 *  - `fdaUdiCode`: required for US TJC compliance; optional for India CDSCO
 *  - `isLifeSupport`: determines SLA tier and assignment rule priority
 */
export interface MedicalEquipmentProfile extends TenantScoped {
  id: string;
  assetId: string;
  manufacturer: string;
  modality: string;
  riskClass: MedicalDeviceRiskClass;
  fdaUdiCode?: string;
  cdscoCertNo?: string;
  rfidTag?: string;
  nfcTag?: string;
  aemEligible: boolean;
  aemCategory?: 'high_risk' | 'medium_risk' | 'low_risk' | 'non_critical';
  isLifeSupport: boolean;
  hospitalDepartment?: string;
  lastCalibrationDate?: Date;
  lastPmDate?: Date;
  warrantyExpiry?: Date;
  softwareVersion?: string;
}

export interface MaintenanceSchedule extends TenantScoped, Versioned {
  id: string;
  code: string;
  name: string;
  description?: string;
  category: PmCategory;
  assetId: string;
  assetIds?: string[];
  siteId: string;
  checklistTemplateId: string;
  procedureId?: string;
  intervalType: IntervalType;
  intervalValue: number;
  rrule?: string;
  timezone: string;
  lastExecutedDate?: Date;
  lastExecutedOdometer?: number;
  lastExecutedRuntimeHours?: number;
  nextDueDate?: Date;
  nextDueOdometer?: number;
  nextDueRuntimeHours?: number;
  dualTriggerMode: 'time_only' | 'meter_only' | 'whichever_first';
  estimatedDurationMinutes?: number;
  requiredManpower?: number;
  assignedPoolId?: string;
  assignedVendorId?: string;
  skillIds?: string[];
  requiredParts?: PmRequiredPart[];
  requiresLoto: boolean;
  requiresPermit: boolean;
  safetyInstructions?: string;
  status: PmScheduleStatus;
  priorityOverride?: WorkOrderPriority;
  autoCreateWorkOrder: boolean;
  riskClassification?: 'low' | 'medium' | 'high' | 'critical';
  departmentTag?: string;
  attachmentUrls?: string[];
  revisionHistory?: PmRevision[];
  isActive: boolean;
  /** AEM (Alternative Equipment Maintenance) fields — hospital vertical only. Ignored by manufacturing PM engine. */
  riskScore?: number;
  aemEligible?: boolean;
  aemCategory?: 'high_risk' | 'medium_risk' | 'low_risk' | 'non_critical';
}

export interface MeterReading extends TenantScoped {
  id: string;
  assetId: string;
  readingDate: Date;
  value: number;
  meterType: IntervalType;
  recordedBy: string;
  source: 'manual' | 'iot' | 'system';
  idempotencyKey?: string;
}

export interface Notification extends TenantScoped {
  id: string;
  recipientUserId: string;
  channel: NotificationChannel;
  type: NotificationType;
  title: string;
  body: string;
  data?: JsonObject;
  status: NotificationStatus;
  sentAt?: Date;
  readAt?: Date;
}

export interface NotificationPreferences extends TenantScoped {
  id: string;
  userId: string;
  preferences: Record<NotificationType, NotificationChannel[]>;
}

export interface OeeRecord extends TenantScoped {
  id: string;
  assetId: string;
  siteId: string;
  date: Date;
  shiftId?: string;
  plannedProductionTime: number;
  actualRunTime: number;
  idealCycleTime: number;
  totalPieces: number;
  goodPieces: number;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
}

export interface PartsIndent extends TenantScoped {
  id: string;
  workOrderId: string;
  taskId?: string;
  requestedBy: string;
  requestedAt: Date;
  status: PartsIndentStatus;
  issuedBy?: string;
  issuedAt?: Date;
  approvedBy?: string;
  approvedAt?: Date;
  rejectedReason?: string;
  notes?: string;
  items: PartsIndentItem[];
}

export interface PartsIndentItem {
  id: string;
  partId: string;
  quantityRequested: number;
  quantityIssued?: number;
}

export interface PmCategoryConfig extends TenantScoped {
  id: string;
  code: string;
  name: string;
  industryType: IndustryType;
  isCustom: boolean;
  isActive: boolean;
}

export interface PmExecutionLog extends TenantScoped {
  id: string;
  scheduleId: string;
  workOrderId?: string;
  executionDate: Date;
  scheduledDate: Date;
  idempotencyKey: string;
  status: 'generated' | 'skipped' | 'failed';
  skipReason?: string;
  failureReason?: string;
  generatedBy: string;
  meterValueAtExecution?: number;
  createdAt: Date;
}

export interface PmRequiredPart {
  partId: string;
  quantity: number;
}

export interface PmRevision {
  version: number;
  changedBy: string;
  changedAt: Date;
  changeDescription: string;
}

export interface Pool extends TenantScoped {
  id: string;
  name: string;
  locationIds: string[];
  skillType: UserRole;
}

export interface Procedure extends TenantScoped {
  id: string;
  title: string;
  description: string;
  category: ProcedureCategory;
  assetCategoryId?: string;
  version: number;
  status: ProcedureStatus;
  createdBy: string;
  createdAt: Date;
  publishedAt?: Date;
  estimatedDurationMinutes?: number;
  requiredTools?: string[];
  safetyWarnings?: string[];
  tags?: string[];
  deviationCount?: number;
  lastDeviationAt?: Date;
  linkedCapaIds?: string[];
}

export type ProcedureDeviationReason = 'step_skipped' | 'value_out_of_range' | 'tool_unavailable' | 'patient_condition' | 'other';

export interface ProcedureDeviation extends TenantScoped {
  id: string;
  procedureId: string;
  procedureStepId?: string;
  workOrderId?: string;
  reportedBy: string;
  reason: ProcedureDeviationReason;
  description: string;
  correctionTaken?: string;
  capaId?: string;
  occurredAt: Date;
  createdAt: Date;
}

export interface ProcedureStep extends TenantScoped {
  id: string;
  procedureId: string;
  sequenceOrder: number;
  title: string;
  instruction: string;
  photoUrls?: string[];
  videoUrl?: string;
  warningText?: string;
  estimatedMinutes?: number;
  requiresPhoto?: boolean;
  requiresSignoff?: boolean;
}

export interface ProductionRun extends TenantScoped {
  id: string;
  assetId: string;
  siteId: string;
  startTime: Date;
  endTime?: Date;
  shiftId?: string;
  operatorId?: string;
  plannedProductionTimeMinutes: number;
  idealCycleTimeSeconds: number;
  totalPiecesProduced: number;
  goodPiecesProduced: number;
  scrapPiecesProduced: number;
  status: 'running' | 'completed' | 'cancelled';
  remarks?: string;
}

export interface PublishEventInput {
  tenantId: string;
  eventType: StandardEventType | string;
  sourceSystem: string;
  payload: JsonObject;
  correlationId?: string;
  requestId?: string;
  traceId?: string;
  apiVersion?: string;
  eventVersion?: string;
  connectorVersion?: string;
}

export interface PurchaseOrder extends TenantScoped {
  id: string;
  vendorId: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  subTotal: number;
  gstAmount: number;
  totalCost: number;
  createdBy: string;
  createdAt: Date;
  approvedBy?: string;
  approvedAt?: Date;
  expectedDeliveryDate?: Date;
  notes?: string;
  gstRate?: number;
}

export interface UsageMetrics {
  tenantId: string;
  activeUsers: number;
  totalAssets: number;
  totalSites: number;
  monthlyWorkOrderCount: number;
  storageBytes: number;
}

export interface PurchaseOrderItem {
  partId: string;
  quantity: number;
  unitCost: number;
  gstRate?: number;
  gstAmount?: number;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: SubscriptionTier;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  limits: {
    maxAssets: number;
    maxUsers: number;
    maxSites: number;
    maxWorkOrdersPerMonth: number;
    maxStorageGb: number;
    features: string[];
  };
  isActive: boolean;
}

export type PricingPlan = SubscriptionPlan;

export interface TenantSubscription extends TenantScoped {
  id: string;
  planId: string;
  status: 'active' | 'past_due' | 'canceled' | 'trialing';
  billingCycle: 'monthly' | 'yearly';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialEnd?: Date;
  cancelAtPeriodEnd: boolean;
  paymentMethodId?: string;
  razorpaySubscriptionId?: string;
  usage: {
    assetsCount: number;
    usersCount: number;
    sitesCount: number;
    monthlyWorkOrderCount: number;
    storageBytes: number;
  };
}

export type Subscription = TenantSubscription;

export const SUBSCRIPTION_REPOSITORY = Symbol('SUBSCRIPTION_REPOSITORY');
export interface SubscriptionRepository {
  findByTenantId(tenantId: string): Promise<TenantSubscription | null>;
  findByTenant(tenantId: string): Promise<TenantSubscription | null>;
  save(subscription: any): Promise<TenantSubscription>;
  saveSubscription(subscription: TenantSubscription): Promise<TenantSubscription>;
  updateUsage(tenantId: string, usage: Partial<TenantSubscription['usage']>): Promise<void>;
  incrementMonthlyWorkOrderCount(tenantId: string): Promise<void>;
}

export const PRICING_PLAN_REPOSITORY = Symbol('PRICING_PLAN_REPOSITORY');
export interface PricingPlanRepository {
  findAll(): Promise<SubscriptionPlan[]>;
  findById(planId: string): Promise<SubscriptionPlan | null>;
  findByTier(tier: SubscriptionTier): Promise<SubscriptionPlan | null>;
  savePlan(plan: SubscriptionPlan): Promise<SubscriptionPlan>;
}

export interface ReportDefinition extends TenantScoped {
  id: string;
  name: string;
  type: ReportType;
  config: JsonObject;
  createdBy: string;
  isShared: boolean;
  layout?: JsonObject;
}

export interface ScheduledReport extends TenantScoped {
  id: string;
  reportDefinitionId: string;
  schedule: ReportSchedule;
  recipients: string[];
  format: ReportFormat;
  lastSentAt?: Date;
  isActive: boolean;
}

export interface ServiceContract extends TenantScoped {
  id: string;
  assetId?: string;
  assetCategoryId?: string;
  contractType: ServiceContractType;
  vendorId: string;
  contractNumber: string;
  startDate: Date;
  endDate: Date;
  coverageType: ContractCoverageType;
  responseSlaMinutes?: number;
  resolutionSlaMinutes?: number;
  currencyCode?: string;
  costPerPeriod?: number;
  costPeriod?: 'monthly' | 'quarterly' | 'annually';
  autoRenew: boolean;
  renewalReminderDays?: number;
  termsDocumentUrl?: string;
  isActive: boolean;
  // Credit policy — controls how vendor SLA breaches convert to tenant credits.
  // Defaults: creditModel = 'none'. See docs/architecture/contract-credit-engine.md.
  creditModel: ContractCreditModel;
  creditUnitAmount?: number; // ₹/day, ₹ flat, or % depending on creditModel
  creditCapPerMonth?: number; // optional max credit per billing period
  gracePeriodMinutes?: number; // breach must exceed this before credit accrues
}

export interface ShutdownWindow extends TenantScoped {
  id: string;
  siteId: string;
  name: string;
  startDate: Date;
  endDate: Date;
  reason: string;
  isRecurring: boolean;
  recurrenceRule?: string;
}

export interface Site extends TenantScoped {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  siteType: SiteType;
  geofenceRadiusMeters: number;
  accessInstructions?: string;
  operatingHours?: JsonObject;
  contactName?: string;
  contactPhone?: string;
  isDeleted?: boolean;
  deletedAt?: Date;
}

export interface Skill extends TenantScoped {
  id: string;
  name: string;
  code: string;
  category: 'technical' | 'safety' | 'certification' | 'general';
  isActive: boolean;
}

export interface SparePart extends TenantScoped {
  id: string;
  name: string;
  partNumber: string;
  category: string;
  siteId: string;
  currentStock: number;
  minStock: number;
  maxStock: number;
  unitCost: number;
  unitOfMeasure: string;
  reorderPoint: number;
  leadTimeDays: number;
  preferredVendorId?: string;
  isActive: boolean;
}

export interface SparePartUsage extends TenantScoped {
  id: string;
  woTaskId: string;
  sparePartId: string;
  quantity: number;
  unitCostAtTimeOfUse: number;
  totalCost: number;
  usedBy: string;
  usedAt: Date;
}

export interface TaskTemplate extends TenantScoped {
  id: string;
  checklistTemplateId: string;
  name: string;
  description?: string;
  slaMinutes: number;
  assignedRole: UserRole;
  estimatedDurationMinutes: number;
  isMandatory: boolean;
  groupId: number;
  sequenceOrder: number;
}

export interface TaskTemplateDependency extends TenantScoped {
  id: string;
  taskTemplateId: string;
  dependsOnTaskTemplateId: string;
}

export interface TenantConfig extends TenantScoped {
  id: string;
  industryType: IndustryType;
  country: string;
  defaultTimezone: string;
  defaultLocale: string;
  defaultCurrency: string;
  pmNumberFormat: string;
  woNumberFormat: string;
  fiscalYearStartMonth: number;
  complianceFrameworks: string[];
  /**
   * Runtime-active capabilities. Source of truth for module visibility and
   * controller gating via `@RequiresCapability`. Industry only seeds the
   * defaults — this list overrides them per tenant.
   */
  capabilities: string[];
  enableCalibration: boolean;
  enableOee: boolean;
  enableLoto: boolean;
  enableOfflineMode: boolean;
  enforceGpsGeofence: boolean;
  maxActiveSchedulesPerAsset: number;
  pmAutoApproval: boolean;
  meterReadingSource: 'manual' | 'iot' | 'both';
  publicAccessToken?: string;
  contactEmail?: string;
  /**
   * When true, all outbound channels (public LLM, WhatsApp, external webhooks) are
   * blocked at the application layer. Only active when CAPABILITY.SOVEREIGN_AI is
   * in the tenant's capabilities list. Typically used by government / air-gapped hospitals.
   */
  airGappedMode?: boolean;
}

export interface TenantHealth extends TenantScoped {
  id: string;
  healthScore: number;
  calculatedAt: Date;
  status: 'healthy' | 'at_risk' | 'churned';
  metrics?: JsonObject;
  dau?: number;
  wau?: number;
  mau?: number;
  woVelocity?: number;
  pmCompliance?: number;
  activeWorkers?: number;
  totalAssets?: number;
}

export interface TravelLog extends TenantScoped {
  id: string;
  userId: string;
  workOrderId?: string;
  startCoords?: GpsCoordinates;
  endCoords: GpsCoordinates;
  distanceKm?: number;
  startedAt?: Date;
  arrivedAt: Date;
  isGeofenceVerified: boolean;
}

export interface User extends TenantScoped {
  id: string;
  name: string;
  role: UserRole;
  skills: string[];
  skillLevel: number;
  deviceToken?: string;
  /** An empty list means every site, as in `hasSiteAccess` of `libs/auth`. A user saved without a list keeps the stored one. */
  siteIds?: string[];
}

export interface UserSkill extends TenantScoped {
  id: string;
  userId: string;
  skillId: string;
  proficiencyLevel: number;
  certifiedAt?: Date;
  certExpiresAt?: Date;
}

export interface VehicleProfile extends TenantScoped {
  id: string;
  assetId: string;
  vehicleType: string;
  engineType: string;
  engineCapacity?: number;
  transmission: string;
  seatingCapacity?: number;
  grossWeightKg?: number;
  registrationNumber: string;
  registrationExpiry?: Date;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  insuranceExpiry?: Date;
  fitnessCertificateExpiry?: Date;
  pollutionCertificateExpiry?: Date;
  currentOdometer?: number;
  odometerUnit: 'km' | 'miles';
  lastServiceOdometer?: number;
  nextServiceOdometer?: number;
  assignedDriverId?: string;
  homeDepotSiteId?: string;
}

export interface Vendor extends TenantScoped {
  id: string;
  name: string;
  vendorCode: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  address?: string;
  specializations?: string[];
  isInternal: boolean;
  rating?: number;
  isActive: boolean;
  gstNumber?: string;
}

export interface WorkerSession extends TenantScoped {
  id: string;
  userId: string;
  poolId: string;
  workDate: string;
  shiftStart: Date;
  shiftEnd: Date;
  checkinTime?: Date;
  checkoutTime?: Date;
  status: WorkerSessionStatus;
  currentTaskId?: string;
}

export interface WoTask extends TenantScoped, Versioned {
  id: string;
  createdAt?: Date;
  workOrderId: string;
  taskTemplateId: string;
  assetId?: string;
  name: string;
  description?: string;
  status: WoTaskStatus;
  slaMinutes: number;
  assignedRole: UserRole;
  estimatedDurationMinutes: number;
  startedAt?: Date;
  completedAt?: Date;
  actualDuration?: number;
  slaBreached: boolean;
  isPaused: boolean;
  pauseCount: number;
  totalPauseDurationMinutes?: number;
  currentPauseStartedAt?: Date;
  pauseReason?: string;
  slaRemainingMinutes?: number;
  requiresLoto: boolean;
  lotoStatus: 'pending' | 'applied' | 'removed';
  lotoAppliedBy?: string;
  lotoAppliedAt?: Date;
  photoUrls?: string[];
  measurementValue?: number;
  measurementUnit?: string;
  notes?: string;
  isDeleted?: boolean;
  deletedAt?: Date;
}

export interface WoTaskAssignment extends TenantScoped {
  id: string;
  woTaskId: string;
  userId: string;
  role: UserRole;
  status: AssignmentStatus;
  assignedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

export interface WorkOrder extends TenantScoped, Versioned {
  id: string;
  siteId: string;
  title?: string;
  description?: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  createdBy: string;
  createdAt: Date;
  assignedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  approvedAt?: Date;
  reopenedAt?: Date;
  reassignmentCount: number;
  progressPercentage: number;
  completionRemarks?: string;
  actualBreakdownReason?: string;
  /**
   * The reason picked from the tenant's breakdown reason list. Until the mobile app has the picker,
   * the free-text `actualBreakdownReason` still satisfies the completion policy on its own.
   */
  breakdownReasonId?: string;
  completionPhotoUrls?: string[];
  reviewRating?: number;
  reviewComment?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  isDeleted?: boolean;
  deletedAt?: Date;
  requiredParts?: PmRequiredPart[];
}

export interface WorkOrderAsset extends TenantScoped {
  id: string;
  workOrderId: string;
  assetId: string;
}

export interface WorkOrderHistory extends TenantScoped {
  id: string;
  workOrderId: string;
  eventType: string;
  fromUserId?: string;
  toUserId?: string;
  reason?: string;
  timestamp: Date;
  metadata: JsonObject;
}

export interface WorkOrderTypePolicy extends TenantScoped {
  id: string;
  workOrderType: WorkOrderType;
  allowDraftStatus: boolean;
  requiresApproval: boolean;
  allowSelfAccept: boolean;
  slaUrgencyMultiplier: number;
  autoEscalate: boolean;
  autoCloseDowntime: boolean;
  requiresCompletionPhoto: boolean;
  requiresBreakdownReason: boolean;
  isActive: boolean;
}

export interface WorkRequest extends TenantScoped {
  id: string;
  title: string;
  description: string;
  requestedBy: string;
  requestedAt: Date;
  priority: 'low' | 'medium' | 'high';
  status: WorkRequestStatus;
  assetId?: string;
  siteId: string;
  photoUrls: string[];
  category: WorkRequestCategory;
  convertedWorkOrderId?: string;
  duplicateWorkOrderId?: string;
  rejectedReason?: string;
  respondedAt?: Date;
  respondedBy?: string;
}

export interface OnboardingProgress extends TenantScoped {
  id: string;
  userId: string;
  steps: {
    siteCreated: boolean;
    assetCreated: boolean;
    workOrderCreated: boolean;
    workOrderAssigned: boolean;
    workOrderCompleted: boolean;
  };
  completedAt?: Date;
  skippedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const ONBOARDING_PROGRESS_REPOSITORY = Symbol('ONBOARDING_PROGRESS_REPOSITORY');
export interface OnboardingProgressRepository {
  findByUser(tenantId: string, userId: string): Promise<OnboardingProgress | null>;
  upsert(progress: OnboardingProgress): Promise<OnboardingProgress>;
}

// ============================================================================
// Contract credits — vendor SLA breach → tenant credit ledger.
// See docs/architecture/contract-credit-engine.md.
// ============================================================================

/**
 * One row per credit-earning event. Snapshotted at compute time so the audit
 * trail survives even if the source contract is later renegotiated.
 */
export interface ContractCreditEvent extends TenantScoped {
  id: string;
  contractId: string;
  assetId: string;
  workOrderId?: string;
  downtimeEventId?: string;
  trigger: ContractCreditTrigger;
  breachStartedAt: Date;
  breachEndedAt?: Date;
  breachMinutes: number;
  creditModel: ContractCreditModel;
  creditAmount: number;
  currencyCode: string;
  status: ContractCreditStatus;
  notes?: string;
  claimedBy?: string;
  claimedAt?: Date;
  appliedInvoiceRef?: string;
  computationVersion: number;
  computedAt: Date;
  recomputedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** Inputs accepted by the repository when creating a new credit row. */
export interface CreateContractCreditEventInput {
  tenantId: string;
  contractId: string;
  assetId: string;
  workOrderId?: string;
  downtimeEventId?: string;
  trigger: ContractCreditTrigger;
  breachStartedAt: Date;
  breachEndedAt?: Date;
  breachMinutes: number;
  creditModel: ContractCreditModel;
  creditAmount: number;
  currencyCode: string;
  status?: ContractCreditStatus;
  notes?: string;
  computationVersion: number;
}

export const CONTRACT_CREDIT_EVENT_REPOSITORY = Symbol('CONTRACT_CREDIT_EVENT_REPOSITORY');

/** What a recalculation changes. Without `breachEndedAt`, the stored one stays. */
export interface ContractCreditRecomputePatch {
  breachEndedAt?: Date;
  breachMinutes: number;
  creditAmount: number;
  computationVersion: number;
}

/** What a change of status writes. A field that is left out stays as it is stored. */
export interface ContractCreditStatusPatch {
  status: ContractCreditStatus;
  notes?: string;
  claimedBy?: string;
  claimedAt?: Date;
  appliedInvoiceRef?: string;
}

export interface ContractCreditEventRepository {
  create(input: CreateContractCreditEventInput): Promise<ContractCreditEvent>;
  findById(tenantId: string, id: string): Promise<ContractCreditEvent | null>;

  /**
   * Idempotency key for the engine — at most one credit row per
   * (tenant, contract, work order) pair. Used to drive the recompute path.
   */
  findOpenForWorkOrder(tenantId: string, contractId: string, workOrderId: string): Promise<ContractCreditEvent | null>;

  listByContract(
    tenantId: string,
    contractId: string,
    filter?: { status?: ContractCreditStatus; from?: Date; to?: Date },
  ): Promise<ContractCreditEvent[]>;

  listByAsset(tenantId: string, assetId: string): Promise<ContractCreditEvent[]>;

  /**
   * Sum of `creditAmount` for credits earned within the billing window —
   * used by the engine to enforce `creditCapPerMonth`.
   */
  sumEarnedInWindow(tenantId: string, contractId: string, windowStart: Date, windowEnd: Date): Promise<number>;

  /**
   * Saves the fields of the patch, and only while the credit has the expected status. Answers null when it saved nothing,
   * because the status is another one by now or the tenant has no such credit.
   */
  updateStatus(
    tenantId: string,
    credit: { id: string; expectedStatus: ContractCreditStatus },
    patch: ContractCreditStatusPatch,
  ): Promise<ContractCreditEvent | null>;

  /**
   * Recompute path — same idempotency key, updated breach duration & amount.
   */
  updateForRecompute(tenantId: string, id: string, patch: ContractCreditRecomputePatch): Promise<ContractCreditEvent>;

  /** As `updateForRecompute`, but only while the credit is "earned". Answers null when it saved nothing. */
  updateEarnedForRecompute(
    tenantId: string,
    id: string,
    patch: ContractCreditRecomputePatch,
  ): Promise<ContractCreditEvent | null>;
}

// ============================================================================
// AI / LLM domain — credential storage, feature routing, usage tracking.
// Multi-provider abstraction; BYOK supported. See docs/roadmap/months-4-9.md.
// ============================================================================

export type AiProviderName = 'claude' | 'openai' | 'gemini' | 'qwen' | 'mistral' | 'azure-openai' | 'self-hosted';

export type AiFeatureKey =
  'wo_drafting' | 'parts_recommendation' | 'wo_summary' | 'summary' | 'anomaly_explanation' | 'embedding';

export type AiUsageStatus = 'success' | 'rate_limited' | 'cost_capped' | 'error';

/**
 * Stored credential for an LLM provider. The `apiKeyCiphertext` is envelope-encrypted
 * — the runtime decrypts it just-in-time via the KMS-held key-encryption-key. Plaintext
 * keys never appear in domain land.
 */
export interface TenantAiCredential extends TenantScoped {
  id: string;
  provider: AiProviderName;
  accountLabel?: string;
  apiKeyCiphertext: Buffer;
  endpointUrl?: string;
  organizationId?: string;
  isByok: boolean;
  isActive: boolean;
  costCapMonthly?: number;
  createdAt: Date;
  updatedAt: Date;
  rotatedAt?: Date;
}

export interface TenantAiFeatureRouting extends TenantScoped {
  tenantId: string;
  featureKey: AiFeatureKey;
  priority: number;
  credentialId: string;
  modelId: string;
  maxTokens?: number;
  temperature?: number;
}

export interface TenantAiUsageLog {
  id: number;
  tenantId: string;
  credentialId: string;
  featureKey: AiFeatureKey;
  modelId: string;
  promptTokens?: number;
  completionTokens?: number;
  costUsd?: number;
  latencyMs?: number;
  status: AiUsageStatus;
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  userId?: string;
  createdAt: Date;
}

export const TENANT_AI_CREDENTIAL_REPOSITORY = Symbol('TENANT_AI_CREDENTIAL_REPOSITORY');
export interface TenantAiCredentialRepository {
  findById(tenantId: string, id: string): Promise<TenantAiCredential | null>;
  listByTenant(tenantId: string): Promise<TenantAiCredential[]>;
  upsert(credential: TenantAiCredential): Promise<TenantAiCredential>;
  delete(tenantId: string, id: string): Promise<void>;
  markRotated(tenantId: string, id: string, ciphertext: Buffer): Promise<void>;
}

export const TENANT_AI_ROUTING_REPOSITORY = Symbol('TENANT_AI_ROUTING_REPOSITORY');
export interface TenantAiRoutingRepository {
  /** Returns the routing chain for a feature, ordered ascending by priority. */
  loadChain(tenantId: string, featureKey: AiFeatureKey): Promise<TenantAiFeatureRouting[]>;
  listByTenant(tenantId: string): Promise<TenantAiFeatureRouting[]>;
  replaceChain(tenantId: string, featureKey: AiFeatureKey, chain: TenantAiFeatureRouting[]): Promise<void>;
}

export const TENANT_AI_USAGE_LOG_REPOSITORY = Symbol('TENANT_AI_USAGE_LOG_REPOSITORY');
export interface TenantAiUsageLogRepository {
  append(entry: Omit<TenantAiUsageLog, 'id'>): Promise<TenantAiUsageLog>;
  /** Sum cost_usd for one credential since the start of the current month (UTC). */
  monthToDateCost(tenantId: string, credentialId: string): Promise<number>;
  /** Recent entries for the tenant — for the Usage tab in settings/ai. */
  recent(tenantId: string, limit: number): Promise<TenantAiUsageLog[]>;
}

// ============================================================================
// AI Provider / Model master data — platform-level reference tables. Not tenant-
// scoped. Updated by migrations, not by tenants. Cached aggressively in the API
// layer since they change rarely.
// ============================================================================

export type AiModelModality = 'chat' | 'embedding';

export interface ProviderMaster {
  id: AiProviderName;
  displayName: string;
  adapterClass: string; // 'ClaudeProvider' — looked up by the registry
  defaultEndpoint?: string;
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsEmbeddings: boolean;
  requiresEndpoint: boolean; // true for azure-openai, self-hosted
  docUrl?: string;
  logoUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ModelMaster {
  id: string; // 'claude-sonnet-4-6'
  providerId: AiProviderName;
  displayName: string;
  inputPer1mUsd: number;
  outputPer1mUsd: number;
  contextWindow?: number;
  modality: AiModelModality;
  recommendedFeatures: AiFeatureKey[];
  defaultMaxTokens?: number;
  defaultTemperature?: number;
  deprecatedAt?: Date;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const PROVIDER_MASTER_REPOSITORY = Symbol('PROVIDER_MASTER_REPOSITORY');
export interface ProviderMasterRepository {
  list(includeInactive?: boolean): Promise<ProviderMaster[]>;
  findById(id: AiProviderName): Promise<ProviderMaster | null>;
}

export const MODEL_MASTER_REPOSITORY = Symbol('MODEL_MASTER_REPOSITORY');
export interface ModelMasterRepository {
  listByProvider(providerId: AiProviderName, includeInactive?: boolean): Promise<ModelMaster[]>;
  listAll(includeInactive?: boolean): Promise<ModelMaster[]>;
  findById(modelId: string): Promise<ModelMaster | null>;
  /** For a feature, return chat models marked as recommended, sorted by sort_order. */
  recommendedForFeature(featureKey: AiFeatureKey): Promise<ModelMaster[]>;
}

export interface WebhookSubscription extends TenantScoped {
  id: string;
  url: string;
  eventTypes: string[];
  secret: string;
  description?: string;
  isActive: boolean;
  lastDeliveredAt?: Date;
  failureCount: number;
}

export interface WebhookSubscriptionRepository {
  findByTenant(tenantId: string): Promise<WebhookSubscription[]>;
  findById(tenantId: string, id: string): Promise<WebhookSubscription | null>;
  findActiveByEventType(tenantId: string, eventType: string): Promise<WebhookSubscription[]>;
  save(subscription: WebhookSubscription): Promise<WebhookSubscription>;
  delete(tenantId: string, id: string): Promise<void>;
}

// ===== EHS / SAFETY MODULE =====

export enum EhsIncidentSeverity {
  Minor = 'minor',
  Moderate = 'moderate',
  Major = 'major',
  Critical = 'critical',
  Fatality = 'fatality',
}

export enum EhsIncidentStatus {
  Reported = 'reported',
  Investigating = 'investigating',
  ActionTaken = 'action_taken',
  Closed = 'closed',
}

export enum NearMissCategory {
  HazardousCondition = 'hazardous_condition',
  UnsafeAct = 'unsafe_act',
  EquipmentFailure = 'equipment_failure',
  Environmental = 'environmental',
  Ergonomic = 'ergonomic',
  Other = 'other',
}

export enum JsaRiskLevel {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Extreme = 'extreme',
}

export enum JsaStatus {
  Draft = 'draft',
  Approved = 'approved',
  Active = 'active',
  Completed = 'completed',
}

export enum SafetyChecklistStatus {
  Pending = 'pending',
  InProgress = 'in_progress',
  Completed = 'completed',
  Overdue = 'overdue',
}

/** Safety incident report — workplace accidents, injuries, property damage. */
export interface EhsIncidentReport extends TenantScoped {
  id: string;
  title: string;
  description: string;
  severity: EhsIncidentSeverity;
  status: EhsIncidentStatus;
  incidentAt: Date;
  locationSiteId?: string;
  locationDescription?: string;
  latitude?: number;
  longitude?: number;
  involvedPersonIds: string[];
  affectedAssetIds: string[];
  linkedWorkOrderId?: string;
  photoUrls: string[];
  rootCause?: string;
  correctiveActions?: string;
  reportedById: string;
  investigatedById?: string;
  closedById?: string;
  closedAt?: Date;
  factoryActSection?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface EhsIncidentReportRepository {
  save(report: EhsIncidentReport): Promise<EhsIncidentReport>;
  findById(tenantId: string, id: string): Promise<EhsIncidentReport | null>;
  findByTenant(tenantId: string): Promise<EhsIncidentReport[]>;
  findByStatus(tenantId: string, status: EhsIncidentStatus): Promise<EhsIncidentReport[]>;
  findBySite(tenantId: string, siteId: string): Promise<EhsIncidentReport[]>;
  findByDateRange(tenantId: string, from: Date, to: Date): Promise<EhsIncidentReport[]>;
  countBySeverity(tenantId: string, from: Date, to: Date): Promise<Record<EhsIncidentSeverity, number>>;
}

/** Near-miss report — a hazardous event that did NOT result in injury/damage but could have. */
export interface NearMissReport extends TenantScoped {
  id: string;
  description: string;
  category: NearMissCategory;
  incidentAt: Date;
  locationSiteId?: string;
  locationDescription?: string;
  latitude?: number;
  longitude?: number;
  affectedAssetIds: string[];
  photoUrls: string[];
  immediateAction: string;
  reportedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NearMissReportRepository {
  save(report: NearMissReport): Promise<NearMissReport>;
  findById(tenantId: string, id: string): Promise<NearMissReport | null>;
  findByTenant(tenantId: string): Promise<NearMissReport[]>;
  findBySite(tenantId: string, siteId: string): Promise<NearMissReport[]>;
  findByDateRange(tenantId: string, from: Date, to: Date): Promise<NearMissReport[]>;
  countByMonth(tenantId: string, year: number, month: number): Promise<number>;
}

/** A single hazard step within a Job Safety Analysis. */
export interface JsaHazard {
  id: string;
  sequenceOrder: number;
  jobStep: string;
  potentialHazard: string;
  riskLevel: JsaRiskLevel;
  controlMeasure: string;
  responsiblePersonId?: string;
}

/** Job Safety Analysis — pre-task risk assessment for high-risk maintenance work. */
export interface JobSafetyAnalysis extends TenantScoped {
  id: string;
  title: string;
  workDescription: string;
  status: JsaStatus;
  linkedWorkOrderId?: string;
  linkedAssetId?: string;
  requiredPpe: string[];
  hazards: JsaHazard[];
  approvedById?: string;
  approvedAt?: Date;
  completedAt?: Date;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobSafetyAnalysisRepository {
  save(jsa: JobSafetyAnalysis): Promise<JobSafetyAnalysis>;
  findById(tenantId: string, id: string): Promise<JobSafetyAnalysis | null>;
  findByTenant(tenantId: string): Promise<JobSafetyAnalysis[]>;
  findByWorkOrder(tenantId: string, workOrderId: string): Promise<JobSafetyAnalysis[]>;
  findByAsset(tenantId: string, assetId: string): Promise<JobSafetyAnalysis[]>;
  findByStatus(tenantId: string, status: JsaStatus): Promise<JobSafetyAnalysis[]>;
}

/** Safety inspection checklist — scheduled or ad-hoc safety walkthrough. */
export interface SafetyChecklist extends TenantScoped {
  id: string;
  title: string;
  status: SafetyChecklistStatus;
  siteId?: string;
  scheduledAt?: Date;
  completedAt?: Date;
  assignedToId?: string;
  items: SafetyChecklistItem[];
  linkedTemplateId?: string;
  factoryActSection?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafetyChecklistItem {
  id: string;
  question: string;
  answer?: 'yes' | 'no' | 'na';
  notes?: string;
  photoUrls: string[];
  isCompliant?: boolean;
}

export interface SafetyChecklistRepository {
  save(checklist: SafetyChecklist): Promise<SafetyChecklist>;
  findById(tenantId: string, id: string): Promise<SafetyChecklist | null>;
  findByTenant(tenantId: string): Promise<SafetyChecklist[]>;
  findBySite(tenantId: string, siteId: string): Promise<SafetyChecklist[]>;
  findByStatus(tenantId: string, status: SafetyChecklistStatus): Promise<SafetyChecklist[]>;
  findOverdue(tenantId: string): Promise<SafetyChecklist[]>;
}
