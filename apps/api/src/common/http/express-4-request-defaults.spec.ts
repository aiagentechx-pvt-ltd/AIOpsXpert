import { Body, Controller, Module, Post, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { keepExpress4RequestDefaults } from './express-4-request-defaults';

@Controller('echo')
class EchoController {
  @Post()
  echo(@Query() query: unknown, @Body() body: unknown) {
    return { query, body };
  }
}

@Module({ controllers: [EchoController] })
class EchoModule {}

describe('keepExpress4RequestDefaults', () => {
  let app: NestExpressApplication;
  let echoUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create<NestExpressApplication>(EchoModule, { logger: false });
    keepExpress4RequestDefaults(app);
    await app.listen(0, '127.0.0.1');
    echoUrl = `${await app.getUrl()}/echo`;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('#269 TC2 nested and repeated query parameters are read', async () => {
    const response = await fetch(`${echoUrl}?site[id]=s1&status=open&status=closed`, { method: 'POST' });

    expect(await response.json()).toMatchObject({ query: { site: { id: 's1' }, status: ['open', 'closed'] } });
  });

  it('#269 TC4 a request without a body reaches the handler with an empty body', async () => {
    const response = await fetch(echoUrl, { method: 'POST' });

    expect(await response.json()).toMatchObject({ body: {} });
  });

  it('#269 TC4 a JSON body reaches the handler as sent', async () => {
    const response = await fetch(echoUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'void' }),
    });

    expect(await response.json()).toMatchObject({ body: { notes: 'void' } });
  });
});
