import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { LinkAssetContractRequest } from './asset.dto';

async function readRefusedFields(body: object): Promise<string[]> {
  const problems = await validate(plainToInstance(LinkAssetContractRequest, body));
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
