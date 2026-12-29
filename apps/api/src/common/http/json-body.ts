import type { NestExpressApplication } from '@nestjs/platform-express';

interface JsonBodyRequest {
  body?: unknown;
  rawBody?: Buffer;
}

/**
 * Reads JSON bodies and keeps the raw body, which the webhook signatures are checked over.
 * Call it before any route is added: a route that is added earlier gets no body.
 */
export function readJsonBodies(app: NestExpressApplication): void {
  app.useBodyParser('json', { verify: keepRawBodyAndClearBody });
}

/** True for a request whose body was received but is not valid JSON. */
export function hasUnreadableBody(request: JsonBodyRequest): boolean {
  return request.rawBody !== undefined && request.body === undefined;
}

/**
 * The parser calls this right before it parses, and sets `body` only when the body is valid JSON.
 * `keepExpress4RequestDefaults` starts `body` as `{}`, so it is cleared here for `hasUnreadableBody`.
 */
function keepRawBodyAndClearBody(request: JsonBodyRequest, _response: unknown, rawBody: Buffer): void {
  request.rawBody = rawBody;
  request.body = undefined;
}
