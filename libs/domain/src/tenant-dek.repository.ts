/**
 * Keeps each tenant's data encryption key (DEK), wrapped by the key encryption key (KEK). See ADR-0009.
 * Implementations store bytes: they never see an unwrapped key and never put a key in a log or an error.
 */
export interface TenantDekRepository {
  /** Null when the tenant has no key, or when its key was deleted. */
  find(tenantId: string): Promise<Buffer | null>;
  /**
   * Stores the key only when the tenant has none. Always use the key this returns, not the one
   * passed in: another caller may have stored its own key first.
   * Throws when the tenant's key was deleted: a new key could not read values encrypted with the old one.
   */
  createIfAbsent(tenantId: string, wrappedDek: Buffer): Promise<Buffer>;
}
