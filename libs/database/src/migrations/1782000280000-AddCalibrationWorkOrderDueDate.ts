import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The due date for which a calibration schedule last got a work order (#416), so that each due date gets one.
 * Additive only. The column starts empty, so a schedule that is already due gets one more work order.
 * Idempotent (IF NOT EXISTS), so a re-run after a partial failure is safe.
 */
export class AddCalibrationWorkOrderDueDate1782000280000 implements MigrationInterface {
  name = 'AddCalibrationWorkOrderDueDate1782000280000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "calibration_schedule" ADD COLUMN IF NOT EXISTS "last_work_order_due_date" timestamp`,
    );
  }

  /** Loses the stored dates: the next daily run creates one more work order for each schedule that is due. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "calibration_schedule" DROP COLUMN IF EXISTS "last_work_order_due_date"`);
  }
}
