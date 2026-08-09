import { MigrationInterface, QueryRunner } from "typeorm";

export class SyncMissingTables1779681358706 implements MigrationInterface {
    name = 'SyncMissingTables1779681358706'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_bf48f6fbd94652e9a60c3e3f1d"`);
        await queryRunner.query(`CREATE TABLE "sensor_devices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "asset_id" uuid NOT NULL, "site_id" uuid NOT NULL, "device_type" character varying NOT NULL, "protocol" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'active', "credentials" character varying, "last_heartbeat" TIMESTAMP, CONSTRAINT "PK_d40e1eb47c111364daaaa72a057" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_73563e55256f00835cca7086f8" ON "sensor_devices" ("tenant_id") `);
        await queryRunner.query(`CREATE TABLE "sensor_readings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "device_id" uuid NOT NULL, "asset_id" uuid NOT NULL, "reading_type" character varying NOT NULL, "value" numeric(14,4) NOT NULL, "unit" character varying NOT NULL, "timestamp" TIMESTAMP NOT NULL, "quality" character varying NOT NULL DEFAULT 'good', "idempotency_key" character varying, "event_version" character varying, CONSTRAINT "PK_ae97fcc8df9e5662d9d007d102b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_9417244ed127d5ef9f2b46750a" ON "sensor_readings" ("tenant_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_458114727641cef6516c4599fa" ON "sensor_readings" ("tenant_id", "asset_id", "reading_type", "timestamp") `);
        await queryRunner.query(`CREATE TABLE "condition_thresholds" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "asset_id" uuid NOT NULL, "reading_type" character varying NOT NULL, "warning_value" numeric(14,4) NOT NULL, "critical_value" numeric(14,4) NOT NULL, "operator" character varying NOT NULL, "sustained_duration_minutes" integer NOT NULL DEFAULT '0', "action" character varying NOT NULL, CONSTRAINT "PK_d65c88e8198ffe20b64871df614" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_e2ecaf4f1efdd70b72524fec97" ON "condition_thresholds" ("tenant_id") `);
        await queryRunner.query(`CREATE TABLE "sensor_alerts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "device_id" uuid NOT NULL, "asset_id" uuid NOT NULL, "alert_type" character varying NOT NULL, "severity" character varying NOT NULL, "reading_value" numeric(14,4) NOT NULL, "threshold_value" numeric(14,4) NOT NULL, "acknowledged_at" TIMESTAMP, "resolved_at" TIMESTAMP, CONSTRAINT "PK_c506012e050872778c28687cf8f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_4907d71c1c35a2303d3128536a" ON "sensor_alerts" ("tenant_id") `);
        await queryRunner.query(`CREATE TABLE "asset_risk_scores" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "asset_id" uuid NOT NULL, "probability_of_failure" numeric(5,4) NOT NULL, "estimated_time_until_failure_hours" integer, "criticality_score" integer NOT NULL, "total_risk_score" numeric(10,2) NOT NULL, CONSTRAINT "PK_94551ce516e68fb3905a94d0796" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_0e79e17c8d31574e20df862cc1" ON "asset_risk_scores" ("tenant_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_e2c56494d56a1e8fb169dd57d9" ON "asset_risk_scores" ("asset_id") `);
        await queryRunner.query(`CREATE TABLE "asset_baselines" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "is_deleted" boolean NOT NULL DEFAULT false, "created_by" character varying, "updated_by" character varying, "asset_id" uuid NOT NULL, "reading_type" character varying(50) NOT NULL, "mean" numeric(10,4) NOT NULL, "std_dev" numeric(10,4) NOT NULL, "p95" numeric(10,4) NOT NULL, "p99" numeric(10,4) NOT NULL, CONSTRAINT "PK_55a620d43cb11ab27347de0d3b9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_a59b7e3d71f3ccba06a467fdaf" ON "asset_baselines" ("tenant_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_f0506998ad8f70f6304ecf73ae" ON "asset_baselines" ("asset_id") `);
        await queryRunner.query(`ALTER TABLE "downtime_record" ALTER COLUMN "version" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "created_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "created_at" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "updated_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "updated_at" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "deleted_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "deleted_at" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "created_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "created_by" character varying`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "updated_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "updated_by" character varying`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "asset_id"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "asset_id" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "work_order_id"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "work_order_id" character varying`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "cause_category"`);
        await queryRunner.query(`DO $$ BEGIN CREATE TYPE "public"."downtime_record_cause_category_enum" AS ENUM('breakdown', 'planned_maintenance', 'waiting_for_parts', 'external', 'calibration', 'unknown'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "cause_category" "public"."downtime_record_cause_category_enum" NOT NULL`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "reported_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "reported_by" character varying NOT NULL`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_0d6ad514322501e12377b8db89" ON "downtime_record" ("tenant_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_asset_notes_tags_gin" ON "asset_notes" ("tags") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_asset_notes_tags_gin"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_0d6ad514322501e12377b8db89"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "reported_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "reported_by" uuid NOT NULL`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "cause_category"`);
        await queryRunner.query(`DROP TYPE "public"."downtime_record_cause_category_enum"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "cause_category" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "work_order_id"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "work_order_id" uuid`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "asset_id"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "asset_id" uuid NOT NULL`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "updated_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "updated_by" uuid`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "created_by"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "created_by" uuid`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "deleted_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "updated_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "downtime_record" DROP COLUMN IF EXISTS "created_at"`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ADD "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "downtime_record" ALTER COLUMN "version" SET DEFAULT '1'`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_f0506998ad8f70f6304ecf73ae"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_a59b7e3d71f3ccba06a467fdaf"`);
        await queryRunner.query(`DROP TABLE "asset_baselines"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_e2c56494d56a1e8fb169dd57d9"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_0e79e17c8d31574e20df862cc1"`);
        await queryRunner.query(`DROP TABLE "asset_risk_scores"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_4907d71c1c35a2303d3128536a"`);
        await queryRunner.query(`DROP TABLE "sensor_alerts"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_e2ecaf4f1efdd70b72524fec97"`);
        await queryRunner.query(`DROP TABLE "condition_thresholds"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_458114727641cef6516c4599fa"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_9417244ed127d5ef9f2b46750a"`);
        await queryRunner.query(`DROP TABLE "sensor_readings"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_73563e55256f00835cca7086f8"`);
        await queryRunner.query(`DROP TABLE "sensor_devices"`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_bf48f6fbd94652e9a60c3e3f1d" ON "asset_notes" ("tags") `);
    }

}
