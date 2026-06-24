import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Converts the high-volume time-series tables into TimescaleDB hypertables and adds
 * the continuous aggregates the IoT power-consumption dashboard depends on.
 *
 * Hand-written (not generated) because TypeORM has no awareness of TimescaleDB.
 *
 * Tables converted:
 *   - sensor_readings  (IoT device ingest — power, vibration, temperature, etc.)
 *   - meter_readings   (operator-recorded or system-recorded usage meters)
 *
 * Retention policy: 365 days of raw rows. The continuous aggregates below provide
 * cheap historical rollups so dashboards never scan raw rows beyond that.
 *
 * Compatibility: when TimescaleDB is not installed (local dev with plain Postgres),
 * the extension creation is skipped and the migration becomes a no-op. The plan is
 * to run TimescaleDB in staging and production; local dev can keep plain Postgres.
 */
export class EnableTimescaleHypertables1715900000000 implements MigrationInterface {
  name = 'EnableTimescaleHypertables1715900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTimescale = await this.timescaleAvailable(queryRunner);

    if (!hasTimescale) {
      console.warn(
        '[migration] TimescaleDB extension not available; skipping hypertable conversion. ' +
        'Install timescaledb to enable in production: https://docs.timescale.com/install/',
      );
      return;
    }

    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE`);

    // ---- sensor_readings ----
    // Convert to hypertable partitioned weekly. `if_not_exists => TRUE` makes the
    // migration idempotent across re-runs.
    await queryRunner.query(`
      SELECT create_hypertable(
        'sensor_readings',
        'timestamp',
        chunk_time_interval => INTERVAL '7 days',
        if_not_exists => TRUE,
        migrate_data => TRUE
      )
    `);

    await queryRunner.query(`
      SELECT add_retention_policy(
        'sensor_readings',
        INTERVAL '365 days',
        if_not_exists => TRUE
      )
    `);

    // Hourly continuous aggregate — average + last value per asset + reading type.
    // The power-consumption widget reads this view, not the raw table.
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS sensor_readings_hourly
      WITH (timescaledb.continuous) AS
      SELECT
        tenant_id,
        asset_id,
        reading_type,
        time_bucket(INTERVAL '1 hour', "timestamp") AS bucket,
        avg(value)::numeric(14,4) AS avg_value,
        max(value)::numeric(14,4) AS max_value,
        min(value)::numeric(14,4) AS min_value,
        last(value, "timestamp")::numeric(14,4) AS last_value,
        count(*)::bigint AS sample_count
      FROM sensor_readings
      GROUP BY tenant_id, asset_id, reading_type, bucket
      WITH NO DATA
    `);

    await queryRunner.query(`
      SELECT add_continuous_aggregate_policy(
        'sensor_readings_hourly',
        start_offset => INTERVAL '7 days',
        end_offset => INTERVAL '15 minutes',
        schedule_interval => INTERVAL '15 minutes',
        if_not_exists => TRUE
      )
    `);

    // Daily continuous aggregate — for week/month dashboard ranges.
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS sensor_readings_daily
      WITH (timescaledb.continuous) AS
      SELECT
        tenant_id,
        asset_id,
        reading_type,
        time_bucket(INTERVAL '1 day', "timestamp") AS bucket,
        avg(value)::numeric(14,4) AS avg_value,
        max(value)::numeric(14,4) AS max_value,
        min(value)::numeric(14,4) AS min_value,
        last(value, "timestamp")::numeric(14,4) AS last_value,
        sum(value)::numeric(18,4) AS sum_value,
        count(*)::bigint AS sample_count
      FROM sensor_readings
      GROUP BY tenant_id, asset_id, reading_type, bucket
      WITH NO DATA
    `);

    await queryRunner.query(`
      SELECT add_continuous_aggregate_policy(
        'sensor_readings_daily',
        start_offset => INTERVAL '90 days',
        end_offset => INTERVAL '1 hour',
        schedule_interval => INTERVAL '1 hour',
        if_not_exists => TRUE
      )
    `);

    // ---- meter_readings ----
    await queryRunner.query(`
      SELECT create_hypertable(
        'meter_readings',
        'readingDate',
        chunk_time_interval => INTERVAL '30 days',
        if_not_exists => TRUE,
        migrate_data => TRUE
      )
    `);

    await queryRunner.query(`
      SELECT add_retention_policy(
        'meter_readings',
        INTERVAL '730 days',
        if_not_exists => TRUE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasTimescale = await this.timescaleAvailable(queryRunner);
    if (!hasTimescale) return;

    await queryRunner.query(`DROP MATERIALIZED VIEW IF EXISTS sensor_readings_daily`);
    await queryRunner.query(`DROP MATERIALIZED VIEW IF EXISTS sensor_readings_hourly`);
    // Retention/aggregate policies are removed automatically when the parent hypertable is dropped,
    // but converting hypertables back to plain tables is destructive. We leave that to a manual
    // operator action — there's no safe automated "down" for hypertable conversion.
  }

  private async timescaleAvailable(queryRunner: QueryRunner): Promise<boolean> {
    const result: Array<{ available: boolean }> = await queryRunner.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb'
      ) AS available
    `);
    return result?.[0]?.available === true;
  }
}
