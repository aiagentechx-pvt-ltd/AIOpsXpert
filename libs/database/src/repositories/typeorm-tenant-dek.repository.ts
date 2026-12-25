import { QueryFailedError, Repository } from 'typeorm';
import { TenantDekRepository } from '@aiopsxpert/domain';
import { TenantDekEntity } from '../entities/tenant-dek.entity';

export class TypeOrmTenantDekRepository implements TenantDekRepository {
  constructor(private readonly repository: Repository<TenantDekEntity>) {}

  async find(tenantId: string): Promise<Buffer | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, isDeleted: false },
    });
    return entity ? entity.wrappedDek : null;
  }

  /**
   * When two callers race, the second insert waits for the first to commit and then does nothing,
   * so both read the key that was stored first. This relies on `UQ_tenant_dek_registry_tenant`.
   */
  async createIfAbsent(tenantId: string, wrappedDek: Buffer): Promise<Buffer> {
    await this.insertUnlessPresent(tenantId, wrappedDek);

    const storedDek = await this.find(tenantId);
    if (!storedDek) {
      // A deleted key is not replaced: values encrypted with it could never be read again.
      throw new Error(`Tenant ${tenantId} has a deleted data encryption key, so no new key was stored`);
    }
    return storedDek;
  }

  private async insertUnlessPresent(tenantId: string, wrappedDek: Buffer): Promise<void> {
    try {
      await this.repository.createQueryBuilder().insert().values({ tenantId, wrappedDek }).orIgnore().execute();
    } catch (error) {
      if (!(error instanceof QueryFailedError)) throw error;
      // QueryFailedError carries the query parameters, and so the key. Keep only its message.
      throw new Error(`The data encryption key of tenant ${tenantId} was not stored: ${error.message}`);
    }
  }
}
