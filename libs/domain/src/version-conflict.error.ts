export class VersionConflictError extends Error {
  constructor(entity: string, id: string, expectedVersion: number, actualVersion: number) {
    super(`${entity} ${id} expected version ${expectedVersion}, received ${actualVersion}`);
    this.name = 'VersionConflictError';
  }
}
