import { describe, expect, it, vi } from 'vitest';
import { updateKeepingIdentity } from './safe-updates';

interface NamedRecord {
  id: string;
  tenantId: string;
  createdAt: Date;
  name?: string | null;
}

describe('updateKeepingIdentity', () => {
  const where = { id: 'record-1', tenantId: 'tenant-a' };

  it.each([
    { left: 'only what a record keeps', updates: { id: 'record-2', tenantId: 'tenant-b', createdAt: new Date(0) } },
    { left: 'no field', updates: {} },
    { left: 'a field without a value', updates: { tenantId: 'tenant-b', name: undefined } },
  ])('#549 TC2 nothing is written when nothing is left to change: $left', async ({ updates }) => {
    const update = vi.fn();

    await updateKeepingIdentity<NamedRecord>({ update }, where, updates);

    expect(update).not.toHaveBeenCalled();
  });

  it('#549 TC2 a field that is cleared is a change', async () => {
    const update = vi.fn();

    await updateKeepingIdentity<NamedRecord>({ update }, where, { tenantId: 'tenant-b', name: null });

    expect(update.mock.calls).toEqual([[where, { name: null }]]);
  });
});
