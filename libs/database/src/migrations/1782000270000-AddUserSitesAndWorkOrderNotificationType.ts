import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The sites of a user, and the notification type of a new work order (#369). Additive only.
 * An empty list means every site, so users who are already stored keep that.
 *
 * PostgreSQL lets nobody use a new enum value before the commit, so nothing here, nor in a migration
 * that runs in the same transaction, may store `work_order_created`.
 * Idempotent (IF NOT EXISTS), so a re-run after a partial failure is safe.
 */
export class AddUserSitesAndWorkOrderNotificationType1782000270000 implements MigrationInterface {
  name = 'AddUserSitesAndWorkOrderNotificationType1782000270000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "app_user" ADD COLUMN IF NOT EXISTS "site_ids" jsonb NOT NULL DEFAULT '[]'`);
    await queryRunner.query(`ALTER TYPE "notifications_type_enum" ADD VALUE IF NOT EXISTS 'work_order_created'`);
  }

  /**
   * Loses the stored sites of every user. Stops, and changes nothing, when a notification uses the new type.
   * The lock keeps new ones out between the check and the change.
   * PostgreSQL cannot remove a value from an enum, so the type is built again without it.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      LOCK TABLE "notifications" IN ACCESS EXCLUSIVE MODE;

      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM "notifications" WHERE "type"::text = 'work_order_created') THEN
          RAISE EXCEPTION 'Cannot revert: notifications of the type work_order_created are stored. Delete them first.';
        END IF;
      END $$;

      ALTER TYPE "notifications_type_enum" RENAME TO "notifications_type_enum_old";
      CREATE TYPE "notifications_type_enum" AS ENUM (
        'sla_warning', 'sla_breach', 'assignment', 'reassignment', 'wo_completed', 'wo_approved',
        'calibration_due', 'pm_due', 'low_stock', 'geofence', 'transfer', 'request_status'
      );
      ALTER TABLE "notifications"
        ALTER COLUMN "type" TYPE "notifications_type_enum" USING "type"::text::"notifications_type_enum";
      DROP TYPE "notifications_type_enum_old";

      ALTER TABLE "app_user" DROP COLUMN IF EXISTS "site_ids";
    `);
  }
}
