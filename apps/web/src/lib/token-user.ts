/** The user a token belongs to. The sign-in and the restored session both read it here, so that a reload keeps the same id. */
export function readUserId(claims: Record<string, unknown>): string {
  // `||`, so that an empty id falls through to the next one.
  return String(claims.user_id || claims.id || claims.sub || '');
}
