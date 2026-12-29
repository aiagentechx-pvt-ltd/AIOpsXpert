import * as zlib from 'node:zlib';
import { Body, Controller, Module, Post, RawBodyRequest, Req, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { IsString } from 'class-validator';
import type { Request } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { keepExpress4RequestDefaults } from './express-4-request-defaults';
import { readJsonBodies } from './json-body';

const SECRET = 'made-up-key';

class SaveKeyRequest {
  @IsString()
  apiKey!: string;
}

@Controller('keys')
class KeyController {
  @Post()
  save(@Body() _body: SaveKeyRequest, @Req() request: RawBodyRequest<Request>) {
    return { rawBody: request.rawBody?.toString() };
  }
}

@Module({ controllers: [KeyController] })
class KeyModule {}

describe('readJsonBodies', () => {
  let app: NestExpressApplication;
  let baseUrl: string;
  const logged: unknown[] = [];

  beforeAll(async () => {
    const recordLog = (...entry: unknown[]) => void logged.push(...entry);
    app = await NestFactory.create<NestExpressApplication>(KeyModule, {
      logger: { log: recordLog, warn: recordLog, error: recordLog },
    });
    // The same, in the same order, as in main.ts.
    keepExpress4RequestDefaults(app);
    app.useGlobalFilters(new GlobalExceptionFilter());
    // The test compiler leaves out the type of the request body, so the pipe is told.
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, expectedType: SaveKeyRequest }));
    readJsonBodies(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    logged.length = 0;
  });

  async function post(path: string, body: string | Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
    });
    return { status: response.status, body: await response.json() };
  }

  it.each([
    { path: '/keys', body: `{"apiKey": ${SECRET}}` },
    { path: '/keys', body: `{"apiKey": "${SECRET}"` },
    { path: '/keys', body: SECRET },
    { path: '/keys', body: `"${SECRET}"` },
    { path: '/no-such-route', body: `{"apiKey": ${SECRET}}` },
  ])('#487 TC1 an unreadable body gets the fixed answer and is not logged: $path $body', async ({ path, body }) => {
    const answer = await post(path, body);

    const message = 'The request body is not valid JSON';
    expect(answer).toEqual({
      status: 400,
      body: {
        success: false,
        data: null,
        error: { code: 'VALIDATION_ERROR', message, details: { fields: message } },
        intlCode: 'ERROR_VALIDATION',
      },
    });
    const log = JSON.stringify(logged);
    expect(log).toContain(`POST ${path} - VALIDATION_ERROR: ${message}`);
    expect(log).not.toContain(SECRET.slice(0, 4));
  });

  it('#487 TC2 a missing field is still named', async () => {
    const answer = await post('/keys', '{}');

    expect(answer).toMatchObject({ status: 400, body: { error: { message: ['apiKey must be a string'] } } });
  });

  it('#487 a valid body reaches the handler, with the raw body as it was sent', async () => {
    const sent = '{ "apiKey":\n "caf\\u00e9" }';

    expect(await post('/keys', sent)).toEqual({ status: 201, body: { rawBody: sent } });
  });

  const TOO_LARGE = {
    status: 413,
    code: 'PAYLOAD_TOO_LARGE',
    intlCode: 'ERROR_PAYLOAD_TOO_LARGE',
    message: 'The request body is too large',
  };
  const UNSUPPORTED = {
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
    intlCode: 'ERROR_UNSUPPORTED_MEDIA_TYPE',
    message: 'The character set or encoding of the request body is not supported',
  };
  const NOT_UNPACKED = {
    status: 400,
    code: 'VALIDATION_ERROR',
    intlCode: 'ERROR_VALIDATION',
    message: 'The request body cannot be unpacked',
  };
  const JSON_BODY = JSON.stringify({ apiKey: SECRET });
  const LARGE_KEY = SECRET.repeat(20_000);
  const form = (charset = 'utf-8') => ({ 'Content-Type': `application/x-www-form-urlencoded; charset=${charset}` });
  const packedWith = (encoding: string) => ({ 'Content-Encoding': encoding });

  it.each([
    { case: 'too large', body: JSON.stringify({ apiKey: LARGE_KEY }), headers: {}, expected: TOO_LARGE },
    { case: 'too large, as a form', body: `apiKey=${LARGE_KEY}`, headers: form(), expected: TOO_LARGE },
    {
      case: 'in an unknown character set',
      body: JSON_BODY,
      headers: { 'Content-Type': 'application/json; charset=latin1' },
      expected: UNSUPPORTED,
    },
    { case: 'in an unknown character set, as a form', body: `apiKey=${SECRET}`, headers: form('none'), expected: UNSUPPORTED },
    { case: 'in an unknown encoding', body: JSON_BODY, headers: packedWith('none'), expected: UNSUPPORTED },
    { case: 'wrongly marked as gzip', body: JSON_BODY, headers: packedWith('gzip'), expected: NOT_UNPACKED },
    { case: 'wrongly marked as deflate', body: JSON_BODY, headers: packedWith('deflate'), expected: NOT_UNPACKED },
    { case: 'wrongly marked as br', body: JSON_BODY, headers: packedWith('br'), expected: NOT_UNPACKED },
    {
      case: 'wrongly marked as zstd',
      body: JSON_BODY,
      headers: packedWith('zstd'),
      // Only newer versions of Node can unpack zstd.
      expected: 'createZstdDecompress' in zlib ? NOT_UNPACKED : UNSUPPORTED,
    },
    {
      case: 'cut off',
      body: Uint8Array.from(zlib.gzipSync(JSON_BODY).subarray(0, 25)),
      headers: packedWith('gzip'),
      expected: NOT_UNPACKED,
    },
  ])('#499 TC1 a body that is $case gets $expected.status', async ({ body, headers, expected }) => {
    const { status, code, intlCode, message } = expected;

    expect(await post('/keys', body, headers)).toEqual({
      status,
      body: {
        success: false,
        data: null,
        error: { code, message },
        intlCode,
      },
    });
    const log = JSON.stringify(logged);
    expect(log).toContain(`POST /keys - ${code}: ${message}`);
    expect(log).not.toContain(SECRET.slice(0, 4));
  });
});
