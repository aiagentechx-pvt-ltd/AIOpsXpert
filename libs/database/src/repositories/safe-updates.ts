import type { FindOptionsWhere, ObjectLiteral, Repository } from 'typeorm';

/** What a stored record keeps for good, whatever the caller of an update passes. */
const PERMANENT_FIELDS = ['id', 'tenantId', 'createdAt'];

/**
 * Writes the updates except the permanent fields. Without another field with a value it writes nothing, because
 * TypeORM would still raise the version and the update time of the record.
 *
 * `NoInfer` leaves the entity to the repository: the updates come as a domain type, which has fewer fields.
 */
export async function updateKeepingIdentity<Entity extends ObjectLiteral>(
  repository: Pick<Repository<Entity>, 'update'>,
  where: FindOptionsWhere<Entity>,
  updates: Partial<NoInfer<Entity>>,
): Promise<void> {
  const safeUpdates = { ...updates };
  for (const field of PERMANENT_FIELDS) {
    Reflect.deleteProperty(safeUpdates, field);
  }

  const hasChange = Object.values(safeUpdates).some((value) => value !== undefined);
  if (hasChange) await repository.update(where, safeUpdates);
}
