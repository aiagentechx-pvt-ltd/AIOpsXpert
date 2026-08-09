import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Baseline schema.
 *
 * The migration history for this database was written against a schema that
 * TypeORM `synchronize` had already created, so no migration ever created the
 * foundational tables. That is invisible on any long-lived database -- the
 * tables were already there -- but it means the chain cannot build a database
 * from nothing: the first ALTER hits a table that does not exist. CI creates a
 * fresh database on every run, so it fails every run, and a new production
 * environment cannot be provisioned at all.
 *
 * This migration supplies the missing foundation: the 66 tables that no other
 * migration creates, derived from the entity definitions themselves. Tables
 * that later migrations DO create are deliberately excluded -- 26 of those use
 * an unguarded CREATE TABLE and would fail with "relation already exists".
 *
 * Timestamped ahead of the previously-earliest migration (1715900000000) so it
 * always runs first. Every statement is idempotent, so applying this to an
 * existing database is a no-op rather than a collision.
 */
export class BaselineSchema1715000000000 implements MigrationInterface {
  name = 'BaselineSchema1715000000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    // ---- enum types ---------------------------------------------------
    await q.query(`DO $$ BEGIN
CREATE TYPE public.api_keys_scope_enum AS ENUM (
    'read_only',
    'read_write',
    'admin'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.app_user_role_enum AS ENUM (
    'mechanic',
    'electrician',
    'supervisor',
    'admin',
    'driver',
    'fleet_mechanic'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.asset_asset_type_enum AS ENUM (
    'machine',
    'vehicle',
    'equipment',
    'facility',
    'infrastructure',
    'instrument',
    'furniture',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.asset_category_criticality_default_enum AS ENUM (
    'low',
    'medium',
    'high',
    'critical'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.asset_decisions_decision_type_enum AS ENUM (
    'scrap',
    'refurbish',
    'sell',
    'donate',
    'decommission'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.asset_ownership_enum AS ENUM (
    'owned',
    'rented',
    'leased',
    'franchised',
    'amc'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.asset_status_enum AS ENUM (
    'grn',
    'active',
    'maintenance',
    'disposed',
    'decommissioned'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.automation_rules_trigger_event_enum AS ENUM (
    'wo_created',
    'wo_completed',
    'sla_warning',
    'sla_breach',
    'pm_due',
    'calibration_due',
    'low_stock',
    'asset_status_changed',
    'request_submitted',
    'iot_threshold_breach'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.customer_feedback_type_enum AS ENUM (
    'feedback',
    'nps',
    'task_survey'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.data_import_jobs_entity_type_enum AS ENUM (
    'asset',
    'asset_category',
    'user',
    'spare_part',
    'maintenance_schedule'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.data_import_jobs_status_enum AS ENUM (
    'pending',
    'validating',
    'previewing',
    'importing',
    'completed',
    'failed',
    'rolled_back'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.designations_tier_enum AS ENUM (
    'field',
    'senior',
    'management',
    'support'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.downtime_record_cause_category_enum AS ENUM (
    'breakdown',
    'planned_maintenance',
    'waiting_for_parts',
    'external',
    'calibration',
    'unknown'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.edge_event_sync_status_enum AS ENUM (
    'pending',
    'synced',
    'conflict',
    'failed'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.escalation_rules_escalation_action_enum AS ENUM (
    'notify_supervisor',
    'notify_plant_manager',
    'reassign',
    'auto_create_wo'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.escalation_rules_trigger_condition_enum AS ENUM (
    'task_not_started',
    'task_not_completed',
    'sla_breach'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.event_status_enum AS ENUM (
    'pending',
    'processing',
    'success',
    'failure',
    'retrying'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.inspection_item_status_enum AS ENUM (
    'pending',
    'passed',
    'failed'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.inspection_status_enum AS ENUM (
    'pending',
    'passed',
    'failed'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.integration_auth_type_enum AS ENUM (
    'api_key',
    'oauth2',
    'saml',
    'certificate',
    'none'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.integration_log_status_enum AS ENUM (
    'pending',
    'processing',
    'success',
    'failure',
    'retrying'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.integration_protocol_enum AS ENUM (
    'REST',
    'webhook',
    'MQTT',
    'file'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.invoice_status_enum AS ENUM (
    'draft',
    'submitted',
    'approved',
    'rejected',
    'paid'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.maintenance_schedules_category_enum AS ENUM (
    'electrical',
    'mechanical',
    'hvac',
    'calibration',
    'safety',
    'facility',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.maintenance_schedules_interval_type_enum AS ENUM (
    'days',
    'hours',
    'cycles',
    'usage_count',
    'odometer_km',
    'odometer_miles',
    'runtime_hours'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.maintenance_schedules_priority_override_enum AS ENUM (
    'low',
    'medium',
    'high',
    'critical'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.maintenance_schedules_status_enum AS ENUM (
    'draft',
    'active',
    'inactive',
    'archived'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.notifications_channel_enum AS ENUM (
    'push',
    'in_app',
    'email',
    'sms',
    'whatsapp'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.notifications_status_enum AS ENUM (
    'pending',
    'sent',
    'delivered',
    'failed',
    'read'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.notifications_type_enum AS ENUM (
    'sla_warning',
    'sla_breach',
    'assignment',
    'reassignment',
    'wo_completed',
    'wo_approved',
    'calibration_due',
    'pm_due',
    'low_stock',
    'geofence',
    'transfer',
    'request_status'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.payments_payment_method_enum AS ENUM (
    'upi',
    'credit_card',
    'bank_transfer',
    'cash',
    'stripe',
    'razorpay'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.payments_status_enum AS ENUM (
    'pending',
    'processing',
    'completed',
    'failed',
    'refunded'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.pm_category_config_industrytype_enum AS ENUM (
    'pharma',
    'automotive',
    'textile',
    'food_processing',
    'hotel',
    'hospital',
    'facility_management',
    'logistics',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.pool_skill_type_enum AS ENUM (
    'mechanic',
    'electrician',
    'supervisor',
    'admin',
    'driver',
    'fleet_mechanic'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.procedures_category_enum AS ENUM (
    'safety',
    'maintenance',
    'inspection',
    'calibration',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.procedures_status_enum AS ENUM (
    'draft',
    'published',
    'archived'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.purchase_orders_status_enum AS ENUM (
    'draft',
    'submitted',
    'approved',
    'received',
    'cancelled'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.report_definitions_type_enum AS ENUM (
    'pre_built',
    'custom',
    'bundled_audit_pack'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.scheduled_reports_format_enum AS ENUM (
    'pdf',
    'csv',
    'excel'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.scheduled_reports_schedule_enum AS ENUM (
    'daily',
    'weekly',
    'monthly'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.site_sitetype_enum AS ENUM (
    'factory',
    'office',
    'hotel',
    'hospital',
    'field',
    'remote',
    'retail',
    'garage',
    'depot'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.task_template_assigned_role_enum AS ENUM (
    'mechanic',
    'electrician',
    'supervisor',
    'admin',
    'driver',
    'fleet_mechanic'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.tenant_config_industrytype_enum AS ENUM (
    'pharma',
    'automotive',
    'textile',
    'food_processing',
    'hotel',
    'hospital',
    'facility_management',
    'logistics',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.wo_task_assigned_role_enum AS ENUM (
    'mechanic',
    'electrician',
    'supervisor',
    'admin',
    'driver',
    'fleet_mechanic'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.wo_task_assignment_role_enum AS ENUM (
    'mechanic',
    'electrician',
    'supervisor',
    'admin',
    'driver',
    'fleet_mechanic'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.wo_task_assignment_status_enum AS ENUM (
    'assigned',
    'in_progress',
    'paused',
    'completed',
    'reassigned'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.wo_task_status_enum AS ENUM (
    'assigned',
    'waiting_for_parts',
    'in_progress',
    'paused',
    'unable_to_fix',
    'completed'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_order_priority_enum AS ENUM (
    'low',
    'medium',
    'high',
    'critical'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_order_status_enum AS ENUM (
    'draft',
    'created',
    'assigned',
    'in_progress',
    'paused',
    'completed',
    'approved',
    'cancelled',
    'reopened'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_order_type_enum AS ENUM (
    'maintenance',
    'breakdown',
    'qco',
    'predictive'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_requests_category_enum AS ENUM (
    'electrical',
    'plumbing',
    'hvac',
    'mechanical',
    'structural',
    'general'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_requests_priority_enum AS ENUM (
    'low',
    'medium',
    'high'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.work_requests_status_enum AS ENUM (
    'submitted',
    'acknowledged',
    'converted',
    'rejected',
    'closed'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
CREATE TYPE public.worker_session_status_enum AS ENUM (
    'active',
    'break',
    'checked_out'
);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);

    // ---- tables -------------------------------------------------------
    await q.query(`CREATE TABLE IF NOT EXISTS public.api_keys (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    key_hash character varying NOT NULL,
    prefix character varying NOT NULL,
    permissions jsonb NOT NULL,
    scope public.api_keys_scope_enum NOT NULL,
    last_used_at timestamp without time zone,
    expires_at timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.app_user (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    role public.app_user_role_enum NOT NULL,
    skills jsonb DEFAULT '[]'::jsonb NOT NULL,
    skill_level integer NOT NULL,
    device_token character varying,
    last_known_lat numeric(10,7),
    last_known_lng numeric(10,7),
    last_location_update timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.asset (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    category_id character varying NOT NULL,
    asset_type public.asset_asset_type_enum NOT NULL,
    serial_number character varying NOT NULL,
    site_id character varying NOT NULL,
    parent_asset_id character varying,
    status public.asset_status_enum DEFAULT 'grn'::public.asset_status_enum NOT NULL,
    mobility character varying NOT NULL,
    deployment character varying NOT NULL,
    ownership public.asset_ownership_enum DEFAULT 'owned'::public.asset_ownership_enum NOT NULL,
    ownership_vendor character varying,
    ownership_contract_ref character varying,
    ownership_start_date date,
    ownership_end_date date,
    currency_code character varying(3),
    ownership_cost_per_month numeric(10,2),
    grn_reference_id character varying,
    commissioning_date timestamp with time zone,
    installation_date timestamp with time zone,
    manufacturer character varying,
    model character varying,
    warranty_expiry date,
    requires_calibration boolean DEFAULT false NOT NULL,
    calibration_status character varying DEFAULT 'not_required'::character varying NOT NULL,
    next_calibration_date date,
    gps_enabled boolean DEFAULT false NOT NULL,
    latitude numeric(10,7),
    longitude numeric(10,7),
    qr_code character varying,
    nfc_tag character varying,
    barcode_value character varying,
    rfid_tag_id character varying,
    custom_attributes jsonb
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.asset_category (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    industry_type character varying NOT NULL,
    criticality_default public.asset_category_criticality_default_enum DEFAULT 'medium'::public.asset_category_criticality_default_enum NOT NULL,
    approval_status character varying DEFAULT 'active'::character varying NOT NULL,
    regulatory_approvals jsonb DEFAULT '[]'::jsonb NOT NULL,
    approved_by character varying,
    approved_at timestamp with time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.asset_category_skill_requirements (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    asset_category_id character varying NOT NULL,
    skill_id uuid NOT NULL,
    min_proficiency integer NOT NULL,
    is_mandatory boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.asset_decisions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    asset_id uuid NOT NULL,
    decision_type public.asset_decisions_decision_type_enum NOT NULL,
    root_cause_analysis text NOT NULL,
    failure_mode character varying,
    recommendations text,
    salvage_value numeric(12,2),
    disposal_cost numeric(12,2),
    replacement_asset_id uuid,
    work_order_id uuid,
    approved_by character varying,
    approved_at timestamp with time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.assignment_log (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    work_order_id character varying NOT NULL,
    selected_user_id character varying NOT NULL,
    load_score numeric(10,2) NOT NULL,
    was_idle boolean NOT NULL,
    was_preempted boolean NOT NULL,
    previous_task_id character varying,
    decision_reason character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.assignment_rules (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    priority integer NOT NULL,
    conditions jsonb NOT NULL,
    strategy jsonb NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.audit_log (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    entity_type character varying NOT NULL,
    entity_id character varying NOT NULL,
    action character varying NOT NULL,
    user_id character varying NOT NULL,
    changes jsonb,
    ip_address character varying,
    user_agent character varying,
    "timestamp" timestamp with time zone NOT NULL,
    prev_hash character varying(64),
    hash character varying(64) DEFAULT ''::character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.automation_rules (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    trigger_event public.automation_rules_trigger_event_enum NOT NULL,
    conditions jsonb NOT NULL,
    actions jsonb NOT NULL,
    execution_count integer DEFAULT 0 NOT NULL,
    last_executed_at timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.business_calendar (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    timezone character varying NOT NULL,
    work_days jsonb NOT NULL,
    work_start_time character varying NOT NULL,
    work_end_time character varying NOT NULL,
    is_24x7 boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.checklist_template (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    category_id character varying NOT NULL,
    operation_type character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.component (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    asset_id character varying NOT NULL,
    name character varying NOT NULL,
    type character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.connector (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    system_type character varying NOT NULL,
    handler_class character varying NOT NULL,
    connector_version character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.currency_master (
    code character varying(3) NOT NULL,
    symbol character varying(10) NOT NULL,
    name character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.customer_feedback (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    type public.customer_feedback_type_enum NOT NULL,
    score integer,
    message text,
    page character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.data_import_jobs (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    entity_type public.data_import_jobs_entity_type_enum NOT NULL,
    file_name character varying NOT NULL,
    status public.data_import_jobs_status_enum DEFAULT 'pending'::public.data_import_jobs_status_enum NOT NULL,
    total_rows integer DEFAULT 0 NOT NULL,
    valid_rows integer DEFAULT 0 NOT NULL,
    error_rows integer DEFAULT 0 NOT NULL,
    errors jsonb,
    completed_at timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.data_mapping (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    integration_id character varying NOT NULL,
    source_field character varying NOT NULL,
    target_field character varying NOT NULL,
    transformation_rule character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.designations (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    code character varying NOT NULL,
    default_role_types jsonb NOT NULL,
    tier public.designations_tier_enum NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.downtime_record (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    asset_id character varying NOT NULL,
    work_order_id character varying,
    started_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    duration_minutes integer,
    cause_category public.downtime_record_cause_category_enum NOT NULL,
    reported_by character varying NOT NULL,
    reported_at timestamp with time zone NOT NULL,
    impact_description text,
    is_planned boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.edge_event (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    device_id character varying NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    sync_status public.edge_event_sync_status_enum DEFAULT 'pending'::public.edge_event_sync_status_enum NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.electronic_signature (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    entity_type character varying NOT NULL,
    entity_id character varying NOT NULL,
    user_id character varying NOT NULL,
    signed_at timestamp with time zone NOT NULL,
    reason character varying NOT NULL,
    signature_hash character varying NOT NULL,
    ip_address character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.escalation_rules (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    trigger_condition public.escalation_rules_trigger_condition_enum NOT NULL,
    delay_minutes integer NOT NULL,
    priority character varying,
    escalation_action public.escalation_rules_escalation_action_enum NOT NULL,
    notify_user_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.event (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    event_type character varying NOT NULL,
    source_system character varying NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    correlation_id character varying NOT NULL,
    processed_at timestamp with time zone,
    status public.event_status_enum DEFAULT 'pending'::public.event_status_enum NOT NULL,
    request_id character varying,
    trace_id character varying,
    api_version character varying,
    event_version character varying,
    connector_version character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.exchange_rate (
    id uuid NOT NULL,
    base_currency_code character varying(3) NOT NULL,
    target_currency_code character varying(3) NOT NULL,
    rate numeric(18,6) NOT NULL,
    effective_date date NOT NULL,
    source character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.feature_flags (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    feature_key character varying NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    enabled_for_percentage integer DEFAULT 0 NOT NULL,
    enabled_for_tenants jsonb DEFAULT '[]'::jsonb NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.holiday (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    calendar_id character varying NOT NULL,
    date date NOT NULL,
    name character varying NOT NULL,
    is_half_day boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.inspection (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    work_order_id character varying NOT NULL,
    asset_id character varying NOT NULL,
    inspector_id character varying NOT NULL,
    status public.inspection_status_enum DEFAULT 'pending'::public.inspection_status_enum NOT NULL,
    remarks character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.inspection_item (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    inspection_id character varying NOT NULL,
    name character varying NOT NULL,
    status public.inspection_item_status_enum DEFAULT 'pending'::public.inspection_item_status_enum NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.integration (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    system_name character varying NOT NULL,
    type character varying NOT NULL,
    protocol public.integration_protocol_enum NOT NULL,
    auth_type public.integration_auth_type_enum NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.integration_log (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    integration_id character varying NOT NULL,
    event_type character varying NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status public.integration_log_status_enum NOT NULL,
    error_message character varying,
    retry_count integer DEFAULT 0 NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.invoice (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    vendor_id uuid NOT NULL,
    contract_id uuid,
    invoice_number character varying NOT NULL,
    status public.invoice_status_enum DEFAULT 'draft'::public.invoice_status_enum NOT NULL,
    total_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    currency character varying(3) DEFAULT 'INR'::character varying NOT NULL,
    attachment_url character varying,
    submitted_at timestamp with time zone,
    approved_at timestamp with time zone,
    paid_at timestamp with time zone,
    rejection_reason text
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.invoice_line_item (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    invoice_id uuid NOT NULL,
    description text NOT NULL,
    quantity numeric(12,4) DEFAULT '1'::numeric NOT NULL,
    unit_price numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    amount numeric(14,2) DEFAULT '0'::numeric NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.maintenance_schedules (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    code character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    category public.maintenance_schedules_category_enum NOT NULL,
    asset_id uuid NOT NULL,
    asset_ids jsonb,
    site_id uuid NOT NULL,
    checklist_template_id uuid NOT NULL,
    procedure_id uuid,
    interval_type public.maintenance_schedules_interval_type_enum NOT NULL,
    interval_value integer NOT NULL,
    rrule character varying,
    timezone character varying(50) NOT NULL,
    last_executed_date timestamp with time zone,
    last_executed_odometer double precision,
    last_executed_runtime_hours double precision,
    next_due_date timestamp with time zone,
    next_due_odometer double precision,
    next_due_runtime_hours double precision,
    dual_trigger_mode character varying(50) DEFAULT 'time_only'::character varying NOT NULL,
    estimated_duration_minutes integer,
    required_manpower integer,
    assigned_pool_id uuid,
    assigned_vendor_id uuid,
    skill_ids jsonb,
    required_parts jsonb,
    requires_loto boolean DEFAULT false NOT NULL,
    requires_permit boolean DEFAULT false NOT NULL,
    safety_instructions text,
    status public.maintenance_schedules_status_enum DEFAULT 'draft'::public.maintenance_schedules_status_enum NOT NULL,
    priority_override public.maintenance_schedules_priority_override_enum,
    auto_create_work_order boolean DEFAULT true NOT NULL,
    risk_classification character varying(50),
    department_tag character varying(100),
    attachment_urls jsonb,
    revision_history jsonb,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.meter_readings (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    "assetId" character varying NOT NULL,
    "readingDate" timestamp without time zone NOT NULL,
    value numeric(15,2) NOT NULL,
    "meterType" character varying NOT NULL,
    "recordedBy" character varying NOT NULL,
    source character varying DEFAULT 'manual'::character varying NOT NULL,
    "idempotencyKey" character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.notification_preferences (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    preferences jsonb NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    recipient_user_id character varying NOT NULL,
    channel public.notifications_channel_enum NOT NULL,
    type public.notifications_type_enum NOT NULL,
    title character varying NOT NULL,
    body text NOT NULL,
    data jsonb,
    status public.notifications_status_enum DEFAULT 'pending'::public.notifications_status_enum NOT NULL,
    sent_at timestamp without time zone,
    read_at timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.oee_records (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    asset_id uuid NOT NULL,
    site_id uuid NOT NULL,
    date date NOT NULL,
    shift_id character varying,
    planned_production_time numeric NOT NULL,
    actual_run_time numeric NOT NULL,
    ideal_cycle_time numeric NOT NULL,
    total_pieces integer NOT NULL,
    good_pieces integer NOT NULL,
    availability numeric NOT NULL,
    performance numeric NOT NULL,
    quality numeric NOT NULL,
    oee numeric NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.onboarding_progress (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    steps jsonb NOT NULL,
    completed_at timestamp without time zone,
    skipped_at timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.payments (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    invoice_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    currency character varying(3) NOT NULL,
    status public.payments_status_enum DEFAULT 'pending'::public.payments_status_enum NOT NULL,
    payment_method public.payments_payment_method_enum NOT NULL,
    reference_number character varying(100),
    gateway_response jsonb,
    processed_at timestamp with time zone,
    processed_by uuid
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.pm_category_config (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    code character varying(100) NOT NULL,
    name character varying(255) NOT NULL,
    "industryType" public.pm_category_config_industrytype_enum NOT NULL,
    is_custom boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.pm_execution_log (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    schedule_id uuid NOT NULL,
    work_order_id uuid,
    execution_date timestamp with time zone NOT NULL,
    scheduled_date timestamp with time zone NOT NULL,
    idempotency_key character varying NOT NULL,
    status character varying NOT NULL,
    skip_reason text,
    failure_reason text,
    generated_by character varying NOT NULL,
    meter_value_at_execution numeric(12,2)
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.pool (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    location_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    skill_type public.pool_skill_type_enum NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.procedure_steps (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    procedure_id uuid NOT NULL,
    sequence_order integer NOT NULL,
    title character varying NOT NULL,
    instruction text NOT NULL,
    photo_urls jsonb DEFAULT '[]'::jsonb NOT NULL,
    video_url character varying,
    warning_text text,
    estimated_minutes integer DEFAULT 0 NOT NULL,
    requires_photo boolean DEFAULT false NOT NULL,
    requires_signoff boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.procedures (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    title character varying NOT NULL,
    description text NOT NULL,
    category public.procedures_category_enum NOT NULL,
    asset_category_id uuid,
    sop_version integer DEFAULT 1 NOT NULL,
    status public.procedures_status_enum DEFAULT 'draft'::public.procedures_status_enum NOT NULL,
    published_at timestamp without time zone,
    estimated_duration_minutes integer DEFAULT 0 NOT NULL,
    required_tools jsonb DEFAULT '[]'::jsonb NOT NULL,
    safety_warnings jsonb DEFAULT '[]'::jsonb NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.purchase_orders (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    vendor_id uuid NOT NULL,
    status public.purchase_orders_status_enum DEFAULT 'draft'::public.purchase_orders_status_enum NOT NULL,
    items jsonb NOT NULL,
    sub_total numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    gst_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    total_cost numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    approved_by character varying,
    approved_at timestamp without time zone,
    expected_delivery_date timestamp without time zone,
    notes text,
    gst_rate numeric(5,2),
    cgst_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    sgst_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    igst_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    hsn_sac character varying(16)
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.report_definitions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    type public.report_definitions_type_enum NOT NULL,
    config jsonb NOT NULL,
    is_shared boolean DEFAULT false NOT NULL,
    layout jsonb
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.scheduled_reports (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    report_definition_id uuid NOT NULL,
    schedule public.scheduled_reports_schedule_enum NOT NULL,
    recipients jsonb NOT NULL,
    format public.scheduled_reports_format_enum NOT NULL,
    last_sent_at timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.shutdown_window (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    site_id uuid NOT NULL,
    name character varying NOT NULL,
    start_date timestamp with time zone NOT NULL,
    end_date timestamp with time zone NOT NULL,
    reason text NOT NULL,
    is_recurring boolean DEFAULT false NOT NULL,
    recurrence_rule character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.site (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    address text NOT NULL,
    latitude numeric(10,7) NOT NULL,
    longitude numeric(10,7) NOT NULL,
    "siteType" public.site_sitetype_enum NOT NULL,
    geofence_radius_meters integer DEFAULT 100 NOT NULL,
    access_instructions text,
    operating_hours jsonb,
    contact_name character varying,
    contact_phone character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.skills (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    code character varying NOT NULL,
    category character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.spare_part_usage (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    wo_task_id uuid NOT NULL,
    spare_part_id uuid NOT NULL,
    quantity numeric NOT NULL,
    unit_cost_at_time_of_use numeric NOT NULL,
    total_cost numeric NOT NULL,
    used_by character varying NOT NULL,
    used_at timestamp without time zone NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.spare_parts (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    name character varying NOT NULL,
    part_number character varying NOT NULL,
    category character varying NOT NULL,
    site_id uuid NOT NULL,
    current_stock numeric DEFAULT '0'::numeric NOT NULL,
    min_stock numeric DEFAULT '0'::numeric NOT NULL,
    max_stock numeric DEFAULT '0'::numeric NOT NULL,
    unit_cost numeric DEFAULT '0'::numeric NOT NULL,
    unit_of_measure character varying NOT NULL,
    reorder_point numeric DEFAULT '0'::numeric NOT NULL,
    lead_time_days integer DEFAULT 0 NOT NULL,
    preferred_vendor_id uuid,
    is_active boolean DEFAULT true NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.task_template (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    checklist_template_id character varying NOT NULL,
    name character varying NOT NULL,
    description character varying,
    sla_minutes integer NOT NULL,
    assigned_role public.task_template_assigned_role_enum NOT NULL,
    estimated_duration_minutes integer NOT NULL,
    is_mandatory boolean DEFAULT true NOT NULL,
    group_id integer NOT NULL,
    sequence_order integer NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.task_template_dependency (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    task_template_id character varying NOT NULL,
    depends_on_task_template_id character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.tenant_config (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    "industryType" public.tenant_config_industrytype_enum DEFAULT 'general'::public.tenant_config_industrytype_enum NOT NULL,
    country character varying(2) NOT NULL,
    default_timezone character varying(50) NOT NULL,
    default_locale character varying(10) NOT NULL,
    default_currency character varying(3) NOT NULL,
    pm_number_format character varying(100) NOT NULL,
    wo_number_format character varying(100) NOT NULL,
    fiscal_year_start_month integer NOT NULL,
    compliance_frameworks jsonb DEFAULT '[]'::jsonb NOT NULL,
    capabilities jsonb DEFAULT '[]'::jsonb NOT NULL,
    enable_calibration boolean DEFAULT false NOT NULL,
    enable_oee boolean DEFAULT false NOT NULL,
    enable_loto boolean DEFAULT false NOT NULL,
    enable_offline_mode boolean DEFAULT true NOT NULL,
    enforce_gps_geofence boolean DEFAULT false NOT NULL,
    max_active_schedules_per_asset integer DEFAULT 10 NOT NULL,
    pm_auto_approval boolean DEFAULT true NOT NULL,
    meter_reading_source character varying(20) DEFAULT 'manual'::character varying NOT NULL,
    public_access_token character varying(100),
    contact_email character varying(255),
    air_gapped_mode boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.travel_log (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    work_order_id character varying,
    start_coords jsonb,
    end_coords jsonb NOT NULL,
    distance_km numeric(10,2),
    started_at timestamp without time zone,
    arrived_at timestamp without time zone NOT NULL,
    is_geofence_verified boolean DEFAULT false NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.user_skills (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    skill_id uuid NOT NULL,
    proficiency_level integer NOT NULL,
    certified_at timestamp without time zone,
    cert_expires_at timestamp without time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.webhook_subscriptions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    url text NOT NULL,
    event_types jsonb NOT NULL,
    secret character varying(256) NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    last_delivered_at timestamp without time zone,
    failure_count integer DEFAULT 0 NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.wo_task (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    work_order_id character varying NOT NULL,
    task_template_id character varying NOT NULL,
    asset_id character varying,
    name character varying NOT NULL,
    description character varying,
    status public.wo_task_status_enum DEFAULT 'assigned'::public.wo_task_status_enum NOT NULL,
    sla_minutes integer NOT NULL,
    assigned_role public.wo_task_assigned_role_enum NOT NULL,
    estimated_duration_minutes integer NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    actual_duration integer,
    sla_breached boolean DEFAULT false NOT NULL,
    is_paused boolean DEFAULT false NOT NULL,
    pause_count integer DEFAULT 0 NOT NULL,
    total_pause_duration_minutes integer DEFAULT 0 NOT NULL,
    current_pause_started_at timestamp with time zone,
    pause_reason character varying,
    sla_remaining_minutes integer,
    photo_urls jsonb,
    measurement_value numeric(12,4),
    measurement_unit character varying,
    notes text,
    requires_loto boolean DEFAULT false NOT NULL,
    loto_status character varying DEFAULT 'pending'::character varying NOT NULL,
    loto_applied_by character varying,
    loto_applied_at timestamp with time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.wo_task_assignment (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    wo_task_id character varying NOT NULL,
    user_id character varying NOT NULL,
    role public.wo_task_assignment_role_enum NOT NULL,
    status public.wo_task_assignment_status_enum DEFAULT 'assigned'::public.wo_task_assignment_status_enum NOT NULL,
    assigned_at timestamp with time zone NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.work_order (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    title character varying,
    site_id character varying NOT NULL,
    description text,
    type public.work_order_type_enum NOT NULL,
    priority public.work_order_priority_enum NOT NULL,
    status public.work_order_status_enum DEFAULT 'created'::public.work_order_status_enum NOT NULL,
    assigned_at timestamp with time zone,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    approved_at timestamp with time zone,
    reopened_at timestamp with time zone,
    reassignment_count integer DEFAULT 0 NOT NULL,
    progress_percentage integer DEFAULT 0 NOT NULL,
    completion_remarks text,
    actual_breakdown_reason character varying,
    completion_photo_urls jsonb,
    review_rating integer,
    review_comment text,
    reviewed_by character varying,
    reviewed_at timestamp with time zone,
    required_parts jsonb
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.work_order_asset (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    work_order_id character varying NOT NULL,
    asset_id character varying NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.work_order_history (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    work_order_id character varying NOT NULL,
    event_type character varying NOT NULL,
    from_user_id character varying,
    to_user_id character varying,
    reason character varying,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.work_requests (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    title character varying NOT NULL,
    description text NOT NULL,
    requested_by character varying NOT NULL,
    requested_at timestamp without time zone NOT NULL,
    priority public.work_requests_priority_enum NOT NULL,
    status public.work_requests_status_enum DEFAULT 'submitted'::public.work_requests_status_enum NOT NULL,
    asset_id uuid,
    site_id uuid NOT NULL,
    photo_urls jsonb DEFAULT '[]'::jsonb NOT NULL,
    category public.work_requests_category_enum NOT NULL,
    converted_work_order_id uuid,
    rejected_reason text,
    responded_at timestamp without time zone,
    responded_by character varying
);`);
    await q.query(`CREATE TABLE IF NOT EXISTS public.worker_session (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tenant_id uuid NOT NULL,
    version integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    deleted_at timestamp without time zone,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by character varying,
    updated_by character varying,
    user_id character varying NOT NULL,
    pool_id character varying NOT NULL,
    work_date date NOT NULL,
    shift_start timestamp with time zone NOT NULL,
    shift_end timestamp with time zone NOT NULL,
    checkin_time timestamp with time zone,
    checkout_time timestamp with time zone,
    status public.worker_session_status_enum DEFAULT 'active'::public.worker_session_status_enum NOT NULL,
    current_task_id character varying
);`);

    // ---- primary keys / unique constraints ----------------------------
    // Postgres has no ADD CONSTRAINT IF NOT EXISTS, so each one is wrapped
    // and duplicate_object is swallowed. That keeps this migration safe to
    // apply to a database that already carries the constraint.
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.wo_task
    ADD CONSTRAINT "PK_01410db6109f4463cee7c72ad15" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.integration_log
    ADD CONSTRAINT "PK_04251015951e26eddba21d8c7e9" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT "PK_05148947415204a897e8beb2553" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.onboarding_progress
    ADD CONSTRAINT "PK_070eb6e4f3132f9d7f29651aa3b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.work_order
    ADD CONSTRAINT "PK_0730e63dd523d397530859cb6d1" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT "PK_07fefa57f7f5ab8fc3f52b3ed0b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.skills
    ADD CONSTRAINT "PK_0d3212120f4ecedf90864d7e298" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.asset
    ADD CONSTRAINT "PK_1209d107fe21482beaea51b745e" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.business_calendar
    ADD CONSTRAINT "PK_14a4bf837e647af2edf17f6c97a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT "PK_15d25c200d9bcd8a33f698daf18" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.tenant_config
    ADD CONSTRAINT "PK_1739ef7722e16d9cfe91c38d34a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.inspection
    ADD CONSTRAINT "PK_1e895c2ae7b7d9d1ec464950013" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.app_user
    ADD CONSTRAINT "PK_22a5c4a3d9b2fb8e4e73fc4ada1" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.work_order_asset
    ADD CONSTRAINT "PK_241e0edfe92c4eb60a9d5b9d9bd" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.oee_records
    ADD CONSTRAINT "PK_2b5067555111a18c286c56b760c" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.maintenance_schedules
    ADD CONSTRAINT "PK_2ce3383b6ff08ab48a28f515e4f" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.event
    ADD CONSTRAINT "PK_30c2f3bbaf6d34a55f8ae6e4614" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.asset_category
    ADD CONSTRAINT "PK_34bcae130ac8ab9cb8f738a40f1" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.automation_rules
    ADD CONSTRAINT "PK_378bed501eacc036895837121c2" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.holiday
    ADD CONSTRAINT "PK_3e7492c25f80418a7aad0aec053" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.edge_event
    ADD CONSTRAINT "PK_43658f511f35576523ceeafef71" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT "PK_4d0a72117fbf387752dbc8506af" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.task_template_dependency
    ADD CONSTRAINT "PK_4e414b4766ccdde83fc1e07dba1" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.scheduled_reports
    ADD CONSTRAINT "PK_4e9443d4280f94e84c7349300a6" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.invoice_line_item
    ADD CONSTRAINT "PK_4ffb12a7ac2bb69aa7234f30b85" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.exchange_rate
    ADD CONSTRAINT "PK_5c5d27d2b900ef6cdeef0398472" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.api_keys
    ADD CONSTRAINT "PK_5c8a79801b44bd27b79228e1dad" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.site
    ADD CONSTRAINT "PK_635c0eeabda8862d5b0237b42b4" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.work_requests
    ADD CONSTRAINT "PK_684184485e2e96c7cd1310c5eb7" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.connector
    ADD CONSTRAINT "PK_6c5a19153f8f3074f2836a2b082" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.spare_parts
    ADD CONSTRAINT "PK_6fe9b0bb96e021d248731580f1b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.work_order_history
    ADD CONSTRAINT "PK_73b0bfefcb47cc8ec4e1a4d0ee6" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.procedure_steps
    ADD CONSTRAINT "PK_78ec04e53a1e71dd42b2cd452fd" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.pm_category_config
    ADD CONSTRAINT "PK_7cc749e9772816bdd3fa820851b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.pm_execution_log
    ADD CONSTRAINT "PK_87f8e57f16fc3a619fbc1a5e37e" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.checklist_template
    ADD CONSTRAINT "PK_894b21b07d6fa016cfbf2dba947" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.data_mapping
    ADD CONSTRAINT "PK_8d6eb228f62e0a5caf5f10e203b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.downtime_record
    ADD CONSTRAINT "PK_9ba89147117dea0e0c7545cc22d" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.worker_session
    ADD CONSTRAINT "PK_9d35228a135aa08da0b546b58ab" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.designations
    ADD CONSTRAINT "PK_a0f024b99b1491a03fc421858ea" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.travel_log
    ADD CONSTRAINT "PK_a83ef5f115d83a277c82eae950a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.asset_category_skill_requirements
    ADD CONSTRAINT "PK_ab5c5220d8ed6809925fb961a05" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.task_template
    ADD CONSTRAINT "PK_b250e915df905dbe641647c8fac" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.assignment_rules
    ADD CONSTRAINT "PK_b2a701c65267def8d951bd91c2d" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.wo_task_assignment
    ADD CONSTRAINT "PK_b5125579f0ae7a215a4b7df3007" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.data_import_jobs
    ADD CONSTRAINT "PK_bbddee343542395b44f8fe2d14a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.customer_feedback
    ADD CONSTRAINT "PK_bf049c5e29858227f202a0aeea4" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.webhook_subscriptions
    ADD CONSTRAINT "PK_bf631ae77d39849d599817fb6f4" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.component
    ADD CONSTRAINT "PK_c084eba2d3b157314de79135f09" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.asset_decisions
    ADD CONSTRAINT "PK_c9d97d5f1f4351a209f4831040d" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.escalation_rules
    ADD CONSTRAINT "PK_d4674a40130565f540dd2d59884" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.pool
    ADD CONSTRAINT "PK_db1bfe411e1516c01120b85f8fe" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT "PK_db657d344e9caacfc9d5cf8bbac" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.shutdown_window
    ADD CONSTRAINT "PK_e1201171535898e387e040154fe" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.meter_readings
    ADD CONSTRAINT "PK_e1a17bbc8bfc32c9d70adc7c2bc" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.procedures
    ADD CONSTRAINT "PK_e7775bab78f27b4c47580b6cb4b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT "PK_e94e2b543f2f218ee68e4f4fad2" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.currency_master
    ADD CONSTRAINT "PK_e95973070a659275255099ac554" PRIMARY KEY (code);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.inspection_item
    ADD CONSTRAINT "PK_ecefc03ff4140b16e2e699d6197" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.assignment_log
    ADD CONSTRAINT "PK_f3249c3a771bb0229fab8664e56" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.integration
    ADD CONSTRAINT "PK_f348d4694945d9dc4c7049a178a" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.spare_part_usage
    ADD CONSTRAINT "PK_f5ecad1c38e9c8c461b82b5eb3b" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.electronic_signature
    ADD CONSTRAINT "PK_fa142cafd33a30f2629a41ff91c" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.report_definitions
    ADD CONSTRAINT "PK_fa3c447eb43b86f206b4f54f033" PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.skills
    ADD CONSTRAINT "UQ_038684d9432434385638dce158d" UNIQUE (code);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.designations
    ADD CONSTRAINT "UQ_092119e4b89786770c1ec3b7c02" UNIQUE (code);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "FK_563a5e248518c623eebd987d43e" FOREIGN KEY (invoice_id) REFERENCES public.invoice(id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.asset_category_skill_requirements
    ADD CONSTRAINT "FK_d918903b33d96ae7cbdfa20c683" FOREIGN KEY (skill_id) REFERENCES public.skills(id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);
    await q.query(`DO $$ BEGIN
ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT "FK_eb69710b0a00f42fb95fc2ac2f5" FOREIGN KEY (skill_id) REFERENCES public.skills(id);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;`);

    // ---- indexes ------------------------------------------------------
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_03f88d5385cb9078773c442abc" ON public.invoice USING btree (vendor_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_070a7d16ce1161f134bd054b75" ON public.work_order USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_0a4692e20c0021fb49d64a40cd" ON public.data_import_jobs USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_0f3b4d74f3cb529dd719e7a559" ON public.oee_records USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_1200eceb75682fecbbfaa33d03" ON public.pm_execution_log USING btree (tenant_id, schedule_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_14c591f8c0dde7197f664afbf8" ON public.integration USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_1977afd34ee70d773ead871de6" ON public.work_requests USING btree (asset_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_1a5a107b8150bf3399674836b4" ON public.shutdown_window USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_1ccd86704487d40cb1926ac6f2" ON public.data_mapping USING btree (tenant_id);`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_22581ab4e2185678b80d69df34" ON public.pm_execution_log USING btree (tenant_id, idempotency_key);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_22621f7b9614358ae862f18557" ON public.asset_decisions USING btree (tenant_id, asset_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_237678c98436e0abb48b3060c8" ON public.purchase_orders USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_24f158c08586f16fc114147688" ON public.onboarding_progress USING btree (user_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_2726bde496d82b6401532ab147" ON public.notifications USING btree (recipient_user_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_28afb889f086cb56d934dec1ad" ON public.spare_part_usage USING btree (wo_task_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_29ed668eb2c458a129aa6bbd31" ON public.app_user USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_2a2f8f8d429fd3b2ed7d3d8f53" ON public.customer_feedback USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_2e83f909a8863ad737ad674476" ON public.tenant_config USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_346ae76b48e8f5042cf93b8df2" ON public.purchase_orders USING btree (vendor_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3a19dcb42c1e66505fe3c5b7a3" ON public.site USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3ac18429c8d27858d79432e0dd" ON public.api_keys USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3ad505acd84ddc689691e165cf" ON public.spare_part_usage USING btree (tenant_id);`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_3c4a7b1fc2d910104c2a82019d" ON public.tenant_config USING btree (public_access_token);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3d6874b35f948b0ceea32f056b" ON public.electronic_signature USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3e33f96023df31c8144944dbbb" ON public.inspection_item USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_3fbb3142a7199d25e02a5956a6" ON public.meter_readings USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_43d6a115dd09868d51494f7545" ON public.designations USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_43ea6b04aef426992257cca9bf" ON public.asset USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_45148f8e24d00193646c882e4c" ON public.work_order USING btree (site_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_47c0fc3e426bee6490702feca7" ON public.worker_session USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_4804f3d49d04bfb604a064173f" ON public.work_order_asset USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_490579f81295907bce71723c57" ON public.automation_rules USING btree (trigger_event);`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_57384430aa1959f4578046c9b8" ON public.api_keys USING btree (key_hash);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_5b8cf6071630d527de523ace4a" ON public.travel_log USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_62db776e5089e5cca3bc256458" ON public.scheduled_reports USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_636624fe8222071903db3fe45b" ON public.work_requests USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_64c90edc7310c6be7c10c96f67" ON public.notification_preferences USING btree (user_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_6870aea372b76c6fa73cab0b3f" ON public.pm_execution_log USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_68d81d7ba7c22615b1fa58a3ff" ON public.wo_task_assignment USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_6a69b810669561dfb08aa8c450" ON public.travel_log USING btree (tenant_id, work_order_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_6fec9c7a9755e0229aa2c6aa15" ON public.travel_log USING btree (tenant_id, user_id, started_at);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_706938143f41efb24ffb55d6d8" ON public.invoice_line_item USING btree (invoice_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_74b523e9ce7c44bf92693aab5f" ON public.work_requests USING btree (site_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_77f29ade11e1d3f2d6e286703c" ON public.business_calendar USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_789bb63142193952a61d4b3d66" ON public.spare_parts USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_7ab66c84368664ab6265d8d4bd" ON public.maintenance_schedules USING btree (asset_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_7dbd8e617b4cc2a031251b88c2" ON public.asset_decisions USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_83007b6b8f1600b443bbfc03db" ON public.scheduled_reports USING btree (report_definition_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_83015c9b8c1c5821461726ab24" ON public.asset_category USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_845c256e36e97f1d971ad71ea8" ON public.pm_category_config USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_86c5ebd50df7bd6e51d3432f32" ON public.task_template USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_89b9c914cb7cdbfc6fdf69f821" ON public.task_template_dependency USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_8bef13bc210709c8975d1372ff" ON public.customer_feedback USING btree (user_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_8ce0776c154c443e780270bbd7" ON public.audit_log USING btree (tenant_id);`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_8ceaadaf48b674721ea2972974" ON public.asset USING btree (serial_number);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_8dc45e3dc5a03f0e6f433cbced" ON public.spare_part_usage USING btree (spare_part_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_8ea4597ece515ab203bcfdd49c" ON public.integration_log USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_9109b53fca5cef7720aca72974" ON public.payments USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_920e9bd8b48b69f62a9f2f09dd" ON public.feature_flags USING btree (feature_key);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_99d39abb380b35f95b180c6ab8" ON public.automation_rules USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_9a9d0616fa777a780beaee0084" ON public.report_definitions USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_9f7060b145d1cd7b8c718b1b86" ON public.webhook_subscriptions USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_9fe9b599f27dbe882da3fcbef3" ON public.oee_records USING btree (site_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_a10ec9e0905199efb0a58415da" ON public.checklist_template USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_a1f34d5b801aba5e28ee880cd4" ON public.procedures USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_a213bb8f7038ab0f681452da70" ON public.assignment_rules USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_a30e0cfe6979e383092d8bfff7" ON public.escalation_rules USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_a613d406234346e0f973d9cd3d" ON public.procedures USING btree (asset_category_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_aef1c7aef3725068e5540f8f00" ON public.notifications USING btree (type);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b0564fcd9cfb5b4b9bd00429de" ON public.feature_flags USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b14e893339e619f51db7d6692f" ON public.invoice USING btree (status);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b2fae163d85f9b82d907bf6f02" ON public.maintenance_schedules USING btree (site_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b3e8938dc5a2c2465e70e11b47" ON public.component USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b5bbcf4bf7a723a05c76ebea33" ON public.event USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b708511d88e1e2f5981629573e" ON public.work_order_history USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_b78eaaf8a769793078c9ad213a" ON public.shutdown_window USING btree (tenant_id, site_id);`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_b8ff17360058420bf6353b1b41" ON public.meter_readings USING btree ("idempotencyKey");`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_badaa3c429f3541b308ed639f4" ON public.asset USING btree (tenant_id, asset_type, status);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_bd927e7767348c08a2f9ad6258" ON public.procedure_steps USING btree (procedure_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_bf226e46891171bf3db4987f5c" ON public.wo_task USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_c5ece353b0bf9d5a84a3f01ab1" ON public.site USING btree (tenant_id, "siteType");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_c7ec75a1a4068196ea74b920df" ON public.invoice USING btree (invoice_number);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_c85044264a73ac672ff1fee2eb" ON public.invoice USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_c88be4b474adf178e988474f3e" ON public.edge_event USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_cbcadd50a1cf5a82e29e584abb" ON public.procedure_steps USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_cc45ebdb94796dd1e87832831d" ON public.invoice_line_item USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_d0a645e39c376c770cf7861ffd" ON public.meter_readings USING btree ("readingDate");`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_d2a92f4b3dc392cf2cfce4b0a3" ON public.spare_parts USING btree (part_number);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_d6d766ac86f4455ab8b4aecf9f" ON public.assignment_log USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_d788a9de973bde2ffecb1c21fa" ON public.holiday USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_d93ddd7e1b890535ecafbb334e" ON public.notifications USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_da3b4da848cdc01bc402fe6675" ON public.connector USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_de26d15c03a6348465f627df91" ON public.user_skills USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e0fed6eef90510da8af4d9d59a" ON public.spare_parts USING btree (site_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e1525dc155ba66ce9dea75b7c2" ON public.asset_category_skill_requirements USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e3afa46ca2bc22222b89b247af" ON public.exchange_rate USING btree (base_currency_code, target_currency_code, effective_date);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e6c335b7665e98bde1add72151" ON public.pool USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e907e614e2cc6216ac076eb75e" ON public.notification_preferences USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_e991225ff2dc2dd389d2b41080" ON public.onboarding_progress USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_ef43ebc2330e9cf7ce13655a6c" ON public.inspection USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_f0872e207ff42f04666ed3d1eb" ON public.meter_readings USING btree ("assetId");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_f2accece66ffe6afb4d2e2f103" ON public.pm_category_config USING btree (tenant_id, code);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_f870d09eaf096c4aac16464342" ON public.skills USING btree (tenant_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_fbb0c56278a87c03befb8d1ce1" ON public.oee_records USING btree (asset_id);`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_fe461515519bc4e871cafa6672" ON public.maintenance_schedules USING btree (tenant_id);`);
  }

  public async down(): Promise<void> {
    // Intentionally not implemented. Reverting the baseline would drop the
    // foundational tables of the whole application; on any database that
    // predates this migration those tables were never created by it in the
    // first place. Roll back by restoring a backup, not by running down().
    throw new Error('BaselineSchema is not reversible -- restore from backup instead.');
  }
}
