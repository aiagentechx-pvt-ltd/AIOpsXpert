import type { FindOptionsWhere, ObjectLiteral, Repository } from 'typeorm';

/** What a stored record keeps for good, whatever the caller of an update passes. */
const IDENTITY_FIELDS = ['id', 'tenantId', 'createdAt'];

/** Writes the updates except the fields of IDENTITY_FIELDS, and writes nothing when no field with a value is left. */
export async function updateKeepingIdentity<Entity extends ObjectLiteral>(
  repository: Pick<Repository<Entity>, 'update'>,
  where: FindOptionsWhere<Entity>,
  updates: Partial<NoInfer<Entity>>,
): Promise<void> {
  const safeUpdates = { ...updates };
  for (const field of IDENTITY_FIELDS) {
    Reflect.deleteProperty(safeUpdates, field);
  }

  const hasChange = Object.values(safeUpdates).some((value) => value !== undefined);
  if (hasChange) await repository.update(where, safeUpdates);
}
