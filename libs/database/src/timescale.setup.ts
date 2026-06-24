import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class TimescaleSetupService implements OnModuleInit {
  private readonly logger = new Logger(TimescaleSetupService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    try {
      // 1. Create Hypertable for sensor_readings if it doesn't exist
      await this.dataSource.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_name = 'sensor_readings'
          ) THEN
            IF NOT EXISTS (
              SELECT FROM timescaledb_information.hypertables 
              WHERE hypertable_name = 'sensor_readings'
            ) THEN
              PERFORM create_hypertable('sensor_readings', 'timestamp', migrate_data => true);
              RAISE NOTICE 'Created hypertable for sensor_readings';
            END IF;
          END IF;
        END $$;
      `);

      // 2. Set up retention policy (keep raw data for 30 days)
      await this.dataSource.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT FROM timescaledb_information.hypertables 
            WHERE hypertable_name = 'sensor_readings'
          ) THEN
            IF NOT EXISTS (
              SELECT FROM timescaledb_information.jobs
              WHERE application_name LIKE 'Drop Chunks%' AND hypertable_name = 'sensor_readings'
            ) THEN
              PERFORM add_retention_policy('sensor_readings', INTERVAL '30 days');
              RAISE NOTICE 'Added 30-day retention policy to sensor_readings';
            END IF;
          END IF;
        END $$;
      `);

      // Note: Continuous aggregates and compression policies require more specific 
      // materialized views which can be added here as needed.
      // Example Compression (compress chunks older than 7 days):
      await this.dataSource.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT FROM timescaledb_information.hypertables 
            WHERE hypertable_name = 'sensor_readings'
          ) THEN
            -- Enable compression on the hypertable
            ALTER TABLE sensor_readings SET (
              timescaledb.compress,
              timescaledb.compress_segmentby = 'tenant_id, asset_id, reading_type',
              timescaledb.compress_orderby = 'timestamp DESC'
            );
            
            -- Add compression policy if it doesn't exist
            IF NOT EXISTS (
              SELECT FROM timescaledb_information.jobs
              WHERE application_name LIKE 'Compress Chunks%' AND hypertable_name = 'sensor_readings'
            ) THEN
              PERFORM add_compression_policy('sensor_readings', INTERVAL '7 days');
              RAISE NOTICE 'Added compression policy to sensor_readings';
            END IF;
          END IF;
        EXCEPTION WHEN undefined_object THEN
            -- timescaledb extension might not be enabled, ignore gracefully
            RAISE NOTICE 'TimescaleDB extension operations skipped (maybe not installed)';
        END $$;
      `);

      this.logger.log('TimescaleDB hypertable setup verified');
    } catch (err) {
      // If Timescale is not installed, we gracefully degrade to standard PostgreSQL
      this.logger.warn('Failed to setup TimescaleDB hypertables. System will operate in standard PostgreSQL mode.', err);
    }
  }
}
