import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The subscription plan catalogue and tenant subscriptions (#13). Additive only.
 * Columns follow `pricing.entity.ts` and `base.entity.ts` exactly, so the schema
 * drift test finds no difference for these tables.
 *
 * `subscription_plans` is a global catalogue: a varchar primary key, no tenant_id
 * and no timestamps. It starts empty; seeding the plans is #58.
 *
 * The primary keys and the tenant index keep TypeORM's generated names: renaming
 * them makes the drift test fail. Idempotent (guarded enum, IF NOT EXISTS), as the
 * migration rules in epic #8 require, so a re-run after a partial failure is safe.
 */
export class AddSubscriptionTables1782000090000 implements MigrationInterface {
  name = 'AddSubscriptionTables1782000090000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'subscription_plans_tier_enum') THEN
          CREATE TYPE "subscription_plans_tier_enum" AS ENUM ('free', 'starter', 'growth', 'pro', 'enterprise');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "subscription_plans" (
        "id"             varchar NOT NULL,
        "name"           varchar NOT NULL,
        "tier"           "subscription_plans_tier_enum" NOT NULL,
        "monthly_price"  numeric(10,2) NOT NULL,
        "yearly_price"   numeric(10,2) NOT NULL,
        "currency"       varchar NOT NULL,
        "limits"         jsonb NOT NULL,
        "is_active"      boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_9ab8fe6918451ab3d0a4fb6bb0c" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "tenant_subscriptions" (
        "id"                        uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                 uuid NOT NULL,
        "version"                   integer NOT NULL,
        "created_at"                timestamp NOT NULL DEFAULT now(),
        "updated_at"                timestamp NOT NULL DEFAULT now(),
        "deleted_at"                timestamp,
        "is_deleted"                boolean NOT NULL DEFAULT false,
        "created_by"                varchar,
        "updated_by"                varchar,
        "plan_id"                   varchar NOT NULL,
        "status"                    varchar NOT NULL,
        "billing_cycle"             varchar NOT NULL,
        "current_period_start"      timestamptz NOT NULL,
        "current_period_end"        timestamptz NOT NULL,
        "trial_end"                 timestamptz,
        "cancel_at_period_end"      boolean NOT NULL DEFAULT false,
        "payment_method_id"         varchar,
        "razorpay_subscription_id"  varchar,
        "usage"                     jsonb NOT NULL,
        CONSTRAINT "PK_9455f2b3b10365e81538a079da3" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_c59c97d5c1343951e044c137f0" ON "tenant_subscriptions" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_c59c97d5c1343951e044c137f0"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_subscriptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_plans"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "subscription_plans_tier_enum"`);
  }
}
