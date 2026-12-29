import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateAssetDto, LinkAssetContractRequest } from './asset.dto';

async function readRefusedFields(body: object, request: new () => object = LinkAssetContractRequest): Promise<string[]> {
  const problems = await validate(plainToInstance(request, body));
  return problems.map((problem) => problem.property);
}

describe('LinkAssetContractRequest', () => {
  it.each([
    { sent: 'a contract', body: { ownership: 'leased', contractId: '4be0643f-1d98-473b-97cd-ca98a65347dd' } },
    { sent: 'no contract', body: { ownership: 'owned', contractId: null } },
  ])('#395 a request with $sent is accepted', async ({ body }) => {
    expect(await readRefusedFields(body)).toEqual([]);
  });

  it.each([
    { sent: 'without contractId', body: { ownership: 'leased' }, refused: ['contractId'] },
    { sent: 'with an empty contractId', body: { ownership: 'leased', contractId: '' }, refused: ['contractId'] },
    { sent: 'with a contractId that is not a uuid', body: { ownership: 'leased', contractId: 'c-1' }, refused: ['contractId'] },
    { sent: 'with an unknown ownership', body: { ownership: 'borrowed', contractId: null }, refused: ['ownership'] },
  ])('#395 a request $sent is refused', async ({ body, refused }) => {
    expect(await readRefusedFields(body)).toEqual(refused);
  });
});

describe('CreateAssetDto', () => {
  const press = { name: 'Press', categoryId: 'presses', status: 'active', ownership: 'owned' };

  it.each([
    { case: 'no site', site: {}, refused: [] },
    { case: 'null for no site', site: { siteId: null }, refused: [] },
    { case: 'a site', site: { siteId: '4be0643f-1d98-473b-97cd-ca98a65347dd' }, refused: [] },
    { case: 'an id without a uuid version', site: { siteId: '11100001-0000-0000-0000-000000000100' }, refused: [] },
    { case: 'a value that is no uuid', site: { siteId: 'site-1' }, refused: ['siteId'] },
  ])('#479 TC3 the site of a request is checked: $case', async ({ site, refused }) => {
    expect(await readRefusedFields({ ...press, ...site }, CreateAssetDto)).toEqual(refused);
  });
});
