import { sign } from 'jsonwebtoken';
import { RoleType } from '@aiopsxpert/domain';

/**
 * Generate a mock IAM JWT for testing purposes.
 */
export function generateDemoToken(overrides: Record<string, any> = {}): string {
  const claims = {
    user_id: 'user-demo-123',
    tenant_id: 'tenant-default',
    role_types: [RoleType.Planner, RoleType.Approver],
    permissions: [
      'asset:read', 
      'work-order:read', 
      'work-order:create', 
      'work-order:update', 
      'workforce:read',
      'settings:manage'
    ],
    menu_permissions: ['dashboard', 'assets', 'work-orders', 'workforce', 'settings'],
    locale: 'en',
    timezone: 'UTC',
    ...overrides
  };

  // In production, use a secure secret and RS256 algorithm
  return sign(claims, 'demo-secret-key');
}
