import { Column, Entity, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

/** One wrapped data encryption key per tenant (ADR-0009). The unwrapped key never touches the database. */
@Entity({ name: 'tenant_dek_registry' })
@Unique('UQ_tenant_dek_registry_tenant', ['tenantId'])
export class TenantDekEntity extends BaseTenantEntity {
  @Column({ name: 'wrapped_dek', type: 'bytea' })
  wrappedDek!: Buffer;
}
