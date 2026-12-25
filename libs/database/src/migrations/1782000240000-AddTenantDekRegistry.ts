import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * One wrapped data encryption key per tenant (#294), in the table ADR-0009 names.
 * Additive only. Columns follow `tenant-dek.entity.ts` and `base.entity.ts` exactly, so the
 * schema drift test finds no difference for this table.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming them makes
 * the drift test fail. The unique constraint is named in the entity; it is what stops a second
 * key for a tenant. Idempotent (IF NOT EXISTS), so a re-run after a partial failure is safe.
 */
export class AddTenantDekRegistry1782000240000 implements MigrationInterface {
  name = 'AddTenantDekRegistry1782000240000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_dek_registry" (
        "id"           uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"    uuid NOT NULL,
        "version"      integer NOT NULL,
        "created_at"   timestamp NOT NULL DEFAULT now(),
        "updated_at"   timestamp NOT NULL DEFAULT now(),
        "deleted_at"   timestamp,
        "is_deleted"   boolean NOT NULL DEFAULT false,
        "created_by"   varchar,
        "updated_by"   varchar,
        "wrapped_dek"  bytea NOT NULL,
        CONSTRAINT "PK_8fa2ddc68f6df5ed5b93031ea1d" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenant_dek_registry_tenant" UNIQUE ("tenant_id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_78964474d78733a041606c2981" ON "tenant_dek_registry" ("tenant_id");
    `);
  }

  /** Dropping the table loses every tenant's key: values encrypted with those keys can then never be read. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_dek_registry"`);
  }
}
