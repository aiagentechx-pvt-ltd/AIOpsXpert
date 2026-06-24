import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ApiKeyScope, JsonObject } from '@aiopsxpert/domain';

@Entity('api_keys')
export class ApiKeyEntity extends BaseTenantEntity {
  @Column()
  name!: string;

  @Column({ name: 'key_hash' })
  @Index({ unique: true })
  keyHash!: string;

  @Column()
  prefix!: string;

  @Column({ type: 'jsonb' })
  permissions!: JsonObject;

  @Column({ type: 'enum', enum: ApiKeyScope })
  scope!: ApiKeyScope;

  @Column({ name: 'last_used_at', nullable: true, type: 'timestamp' })
  lastUsedAt?: Date;

  @Column({ name: 'expires_at', nullable: true, type: 'timestamp' })
  expiresAt?: Date;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
