import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { IS_PUBLIC_KEY } from '../../common/guards/auth.guard';
import { WorkRequestController } from './work-request.controller';

interface WorkRequestRoute {
  route: string;
  isPublic: boolean;
}

/** Read from the controller itself, so that a route added later is checked too. */
function listRoutes(): WorkRequestRoute[] {
  const isControllerPublic = Reflect.getMetadata(IS_PUBLIC_KEY, WorkRequestController) === true;

  return Object.values(Object.getOwnPropertyDescriptors(WorkRequestController.prototype))
    .map((descriptor) => descriptor.value)
    .filter((handler) => Reflect.hasMetadata(METHOD_METADATA, handler))
    .map((handler) => ({
      route: `${RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)]} ${Reflect.getMetadata(PATH_METADATA, handler)}`,
      isPublic: isControllerPublic || Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true,
    }));
}

describe('WorkRequestController', () => {
  const routes = listRoutes();

  it.each(routes)('#447 TC1 every work request route needs a signed-in user: $route', ({ isPublic }) => {
    expect(isPublic).toBe(false);
  });

  it('#447 TC1 requests are created on one route only', () => {
    const createRoutes = routes.map(({ route }) => route).filter((route) => route.startsWith('POST'));

    expect(createRoutes).toEqual(['POST /', 'POST :id/convert']);
  });
});
