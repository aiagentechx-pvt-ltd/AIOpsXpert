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

  async function post(path: string, body: string) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    // The parser quotes only the first characters of a long text.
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
});
