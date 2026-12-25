import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import { BadRequestException } from '@nestjs/common';
import { ConflictDecision, TenantContext, UnauthorizedError } from '@aiopsxpert/domain';
import { ConflictResolveController } from './conflict-resolve.controller';

function makeRepo() {
  return {
    save: vi.fn(async (log) => log),
    findByEntity: vi.fn(),
  } as unknown as import('@aiopsxpert/domain').ConflictResolutionLogRepository;
}

function makeContext() {
  return TenantContext.create({ tenantId: 't1', userId: 'user-1' });
}

describe('ConflictResolveController', () => {
  it('records a server-accepted decision', async () => {
    const repo = makeRepo();
    const ctrl = new ConflictResolveController(repo, makeContext());
    const result = await ctrl.resolve('evt_1', {
      decision: 'server',
      serverState: { status: 'APPROVED' },
      localState: { status: 'COMPLETED' },
    });
    expect(result.decision).toBe('server');
    expect(repo.save).toHaveBeenCalledOnce();
  });

  it('records a local-kept decision', async () => {
    const repo = makeRepo();
    const ctrl = new ConflictResolveController(repo, makeContext());
    const result = await ctrl.resolve('evt_2', {
      decision: 'local',
      serverState: {},
      localState: { name: 'Test' },
    });
    expect(result.decision).toBe('local');
  });

  it('rejects force without a reason', async () => {
    const ctrl = new ConflictResolveController(makeRepo(), makeContext());
    await expect(
      ctrl.resolve('evt_3', {
        decision: 'force',
        serverState: {},
        localState: {},
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects force with whitespace-only reason', async () => {
    const ctrl = new ConflictResolveController(makeRepo(), makeContext());
    await expect(
      ctrl.resolve('evt_4', {
        decision: 'force',
        reason: '   ',
        serverState: {},
        localState: {},
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts force when a reason is provided', async () => {
    const repo = makeRepo();
    const ctrl = new ConflictResolveController(repo, makeContext());
    const result = await ctrl.resolve('evt_5', {
      decision: 'force',
      reason: 'Server data was overwritten by a stale offline submit.',
      serverState: { status: 'X' },
      localState: { status: 'Y' },
    });
    expect(result.decision).toBe('force');
    expect(result.reason).toBeDefined();
  });

  it('rejects an unknown decision value', async () => {
    const ctrl = new ConflictResolveController(makeRepo(), makeContext());
    await expect(
      ctrl.resolve('evt_6', {
        // @ts-expect-error testing invalid input
        decision: 'invalid',
        serverState: {},
        localState: {},
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('#139 TC2 work-order module rows get uuid ids: conflict resolution log', async () => {
    const ctrl = new ConflictResolveController(makeRepo(), makeContext());

    const result = await ctrl.resolve('evt_7', { decision: 'server', serverState: {}, localState: {} });

    expect(isUuid(result.id)).toBe(true);
  });

  it.each<{ decision: ConflictDecision }>([{ decision: 'server' }, { decision: 'local' }, { decision: 'force' }])(
    '#276 TC1 a resolved conflict names the signed-in user, whatever the body says: $decision',
    async ({ decision }) => {
      const repo = makeRepo();
      const ctrl = new ConflictResolveController(repo, makeContext());
      const body = { decision, reason: 'Checked on site', serverState: {}, localState: {}, decidedBy: 'user-2' };

      await ctrl.resolve('evt_8', body);

      expect(repo.save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ decision, decidedBy: 'user-1' }));
    },
  );

  it('#276 TC2 a conflict cannot be resolved without a signed-in user', async () => {
    const repo = makeRepo();
    const ctrl = new ConflictResolveController(repo, TenantContext.create({ tenantId: 't1' }));

    const resolving = ctrl.resolve('evt_9', { decision: 'server', serverState: {}, localState: {} });

    await expect(resolving).rejects.toBeInstanceOf(UnauthorizedError);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
