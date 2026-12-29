import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateWorkRequestRequest } from './work-request.dto';

const SITE_ID = 'aaaaaaaa-0000-4000-8000-000000000001';

async function readRefusedFields(siteAndAsset: object): Promise<string[]> {
  const body = { title: 'Oil leak', description: 'Oil', requestedBy: 'Operator', priority: 'high', category: 'mechanical' };
  const problems = await validate(plainToInstance(CreateWorkRequestRequest, { ...body, ...siteAndAsset }));
  return problems.map((problem) => problem.property);
}

describe('CreateWorkRequestRequest', () => {
  it.each([
    { case: 'a site and an asset', siteAndAsset: { siteId: SITE_ID, assetId: SITE_ID } },
    { case: 'a site alone', siteAndAsset: { siteId: SITE_ID } },
    {
      case: 'ids without a uuid version',
      siteAndAsset: { siteId: '11100001-0000-0000-0000-000000000100', assetId: '11100001-0000-0000-0000-000000000200' },
    },
  ])('#485 TC3 the request accepts $case', async ({ siteAndAsset }) => {
    expect(await readRefusedFields(siteAndAsset)).toEqual([]);
  });

  it('#485 TC3 the request refuses values that are no uuid', async () => {
    expect(await readRefusedFields({ siteId: 'site-1', assetId: 'asset-1' })).toEqual(['assetId', 'siteId']);
  });
});
