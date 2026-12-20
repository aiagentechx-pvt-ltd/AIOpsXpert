import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { TypeOrmAssetNoteRepository } from './asset-note.repository';
import { AssetNoteEntity } from '../entities/asset-note.entity';

describe('Timestamps on entities moved to timestamptz keep their instant (#23)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT = uuidv4();

  async function serverClock(): Promise<Date> {
    const [row]: { now: Date }[] = await AppDataSource.query(`SELECT clock_timestamp() AS now`);
    return row.now;
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  afterAll(async () => {
    await AppDataSource.getRepository(AssetNoteEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#23 TC2 a note's created_at keeps the instant the server wrote it", async () => {
    const noteRepo = new TypeOrmAssetNoteRepository(AppDataSource.getRepository(AssetNoteEntity));
    const beforeWrite = await serverClock();

    const saved = await noteRepo.save({
      id: uuidv4(),
      tenantId: TENANT,
      assetId: uuidv4(),
      authorId: uuidv4(),
      noteType: 'observation',
      body: 'Bearing noise on the drive end after the night shift.',
      attachments: [],
      linkedSparePartIds: [],
      tags: [],
      visibility: 'org',
      isPinned: false,
      // Required by AssetNote; save() ignores it, so created_at comes from the database default.
      createdAt: new Date(),
    });
    const afterWrite = await serverClock();
    const found = await noteRepo.findById(TENANT, saved.id);
    const [stored]: { created_ms: string }[] = await AppDataSource.query(
      // floor, not a cast: a JS Date truncates the stored microseconds, a bigint cast rounds them.
      `SELECT floor(extract(epoch FROM created_at) * 1000)::bigint AS created_ms
         FROM asset_notes WHERE id = $1 AND tenant_id = $2`,
      [saved.id, TENANT],
    );

    expect(found?.createdAt.getTime()).toBe(Number(stored.created_ms));
    expect(found?.createdAt.getTime()).toBeGreaterThanOrEqual(beforeWrite.getTime());
    expect(found?.createdAt.getTime()).toBeLessThanOrEqual(afterWrite.getTime());
  });
});
