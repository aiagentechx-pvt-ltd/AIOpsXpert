import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/**
 * Keeps two Express 4 defaults that the controllers and query DTOs rely on and Express 5 changed.
 * Call it before any body parser is added.
 */
export function keepExpress4RequestDefaults(app: NestExpressApplication): void {
  // Nested (`a[b]=c`) and repeated query parameters.
  app.set('query parser', 'extended');
  // A request without a body: handlers read `body.field` directly.
  app.use(startWithEmptyBody);
}

function startWithEmptyBody(req: Request, _res: Response, next: NextFunction): void {
  req.body = {};
  next();
}
