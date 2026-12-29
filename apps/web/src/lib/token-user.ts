/** The user a token belongs to. The sign-in and the restored session both read it here, so that a reload keeps the same id. */
export function readUserId(claims: Record<string, unknown>): string {
  return String(claims.user_id || claims.id || claims.sub || '');
}
