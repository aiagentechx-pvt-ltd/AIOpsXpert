import { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { BaseResponse } from '@aiopsxpert/api-contracts';
import type { Queue } from 'bullmq';
import type { Request, Response } from 'express';
import { baseLogger } from '../common/logger/structured-logger.service';
import { QUEUE_MAINTENANCE, QUEUE_SYSTEM } from './scheduler.constants';

const QUEUE_ADMIN_PATH = '/admin/queues';

/**
 * Mounts the queue admin page (Bull Board) when QUEUE_ADMIN_ENABLED is "true".
 *
 * The page is mounted straight on the web server, so no guard runs for it: it has
 * no sign-in of its own. Switch it on only on a host the internet cannot reach.
 */
export async function mountQueueAdminPage(app: INestApplication): Promise<void> {
  if (process.env.QUEUE_ADMIN_ENABLED !== 'true') {
    // Without this, the tenant middleware would answer 400 before the 404.
    app.use(QUEUE_ADMIN_PATH, answerNotFound);
    return;
  }

  try {
    app.use(QUEUE_ADMIN_PATH, await createQueueAdminRouter(app));
  } catch (error) {
    // The page is not critical: the API starts without it.
    baseLogger.warn({ err: error }, 'Bull Board not mounted');
  }
}

/** Loads the page's packages only when they are needed. */
async function createQueueAdminRouter(app: INestApplication) {
  const { createBullBoard } = await import('@bull-board/api');
  const { BullMQAdapter } = await import('@bull-board/api/bullMQAdapter');
  const { ExpressAdapter } = await import('@bull-board/express');

  const maintenanceQueue = app.get<Queue>(getQueueToken(QUEUE_MAINTENANCE));
  const systemQueue = app.get<Queue>(getQueueToken(QUEUE_SYSTEM));

  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(QUEUE_ADMIN_PATH);
  createBullBoard({
    queues: [new BullMQAdapter(maintenanceQueue), new BullMQAdapter(systemQueue)],
    serverAdapter,
  });
  return serverAdapter.getRouter();
}

function answerNotFound(_req: Request, res: Response): void {
  const notFoundResponse: BaseResponse<null> = {
    success: false,
    data: null,
    error: { code: 'NOT_FOUND', message: 'Resource not found' },
    intlCode: 'ERROR_NOT_FOUND',
  };
  res.status(404).json(notFoundResponse);
}
