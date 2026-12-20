import { Column, CreateDateColumn, DeleteDateColumn, Index, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';

/**
 * Standard columns for tables created by the baseline migration
 * (`1715000000000-BaselineSchema`), whose timestamps have no time zone. Tables
 * whose migrations use `timestamptz` extend `BaseTenantTimestamptzEntity`.
 */
export abstract class BaseTenantEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @VersionColumn({ name: 'version' })
  version!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  @Column({ name: 'is_deleted', default: false })
  isDeleted!: boolean;

  @Column({ nullable: true, type: 'varchar', name: 'created_by' })
  createdBy?: string;

  @Column({ nullable: true, type: 'varchar', name: 'updated_by' })
  updatedBy?: string;
}

/**
 * The same columns as `BaseTenantEntity`, for tables whose migrations store zoned
 * timestamps (#20): `created_at`, `updated_at` and `deleted_at` are `timestamptz`,
 * and `version` defaults to 1, as those migrations create it. Tables from the
 * baseline schema keep `BaseTenantEntity`; an entity must describe its table as
 * the migrations built it.
 *
 * The columns are repeated rather than extending `BaseTenantEntity` because
 * TypeORM keeps the parent's column definition when a subclass redeclares the
 * property (tried with `declare` fields; the schema drift test still saw the
 * parent's types), so an override would silently not apply.
 */
export abstract class BaseTenantTimestamptzEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @VersionColumn({ name: 'version', default: 1 })
  version!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt?: Date;

  @Column({ name: 'is_deleted', default: false })
  isDeleted!: boolean;

  @Column({ nullable: true, type: 'varchar', name: 'created_by' })
  createdBy?: string;

  @Column({ nullable: true, type: 'varchar', name: 'updated_by' })
  updatedBy?: string;
}
