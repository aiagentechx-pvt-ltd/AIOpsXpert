/**
 * Registration exemptions: entity classes under `libs/database/src/entities`
 * that are not yet in the `entities` list in `data-source.ts`, each mapped to
 * the task that registers it.
 *
 * TypeORM cannot query an unregistered entity, so every call through its
 * repository fails at runtime. `entity-registration.spec.ts` fails when a class
 * is neither registered nor listed here, when a listed class is already
 * registered, and when an entry names no class, so each entry must be removed
 * when its task registers the class. The test cannot stop a new entry from
 * being added: add one only for a class whose registering task already exists.
 */
export const entitiesPendingRegistration: Readonly<Record<string, string>> = {
  WoTypePolicyEntity: '#11',
  SubscriptionEntity: '#13',
  PricingPlanEntity: '#13',
  VendorEntity: '#14',
  ServiceContractEntity: '#14',
  PartsIndentEntity: '#15',
  CalibrationScheduleEntity: '#16',
  CalibrationRecordEntity: '#16',
  CalibrationCertificateEntity: '#16',
  ProductionRunEntity: '#17',
  AssetTransferLogEntity: '#18',
  MachineProfileEntity: '#19',
  VehicleProfileEntity: '#19',
  DriftEventEntity: '#27',
  AssetBaselineV2Entity: '#27',
  AssetOperatingStateV2Entity: '#27',
  DetectorConfigV2Entity: '#27',
  AuditJobRunEntity: '#28',
  ConflictResolutionLogEntity: '#28',
  ManualEmbeddingEntity: '#28',
  MigrationSnapshotEntity: '#28',
  ContractCreditEventEntity: '#28',
  BatchAssetLinkEntity: '#29',
  EvidenceRecordEntity: '#29',
  LineClearanceRecordEntity: '#29',
  ProcessWorkflowInstanceEntity: '#29',
  RegulatedAuditLedgerEntity: '#29',
  WorkflowDefinitionEntity: '#29',
  WorkflowDefinitionVersionEntity: '#29',
};
