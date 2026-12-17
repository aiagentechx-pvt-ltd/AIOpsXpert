import 'reflect-metadata';
import { RequestMethod, Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { IS_PUBLIC_KEY } from '../../common/guards/auth.guard';
import { DashboardController } from '../dashboard/dashboard.controller';
import { HealthController, ReadinessController } from './health.controller';

/**
 * Guards the probe routes against shadowing.
 *
 * Docker's HEALTHCHECK and Traefik call GET /health without a JWT. Controllers
 * mounted directly on AppModule register before HealthModule's, so a second
 * GET /health there wins; without @Public() the global TenantGuard answers 401,
 * Docker marks the container unhealthy, and Traefik stops routing to the API.
 *
 * DashboardController is checked because it is mounted at the root path on
 * AppModule and once carried exactly such a duplicate.
 */

interface RouteEntry {
  owner: string;
  path: string;
  isPublic: boolean;
}

const PROBE_PATHS = ['/health', '/readiness'];

function normalizePath(...parts: Array<string | string[] | undefined>): string {
  const joined = parts.map((part) => (Array.isArray(part) ? part[0] : part) ?? '').join('/');
  return '/' + joined.split('/').filter(Boolean).join('/');
}

function getRoutes(controller: Type): RouteEntry[] {
  const basePath = Reflect.getMetadata(PATH_METADATA, controller);
  const classIsPublic = Reflect.getMetadata(IS_PUBLIC_KEY, controller) === true;
  const proto = controller.prototype;

  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor' && typeof proto[name] === 'function')
    .filter((name) => Reflect.getMetadata(METHOD_METADATA, proto[name]) === RequestMethod.GET)
    .map((name) => ({
      owner: `${controller.name}.${name}`,
      path: normalizePath(basePath, Reflect.getMetadata(PATH_METADATA, proto[name])),
      isPublic: classIsPublic || Reflect.getMetadata(IS_PUBLIC_KEY, proto[name]) === true,
    }));
}

describe('health probe routes', () => {
  const routes = [HealthController, ReadinessController, DashboardController].flatMap(getRoutes);

  it.each(PROBE_PATHS)('declares GET %s exactly once, so no root controller can shadow it', (probePath) => {
    const owners = routes.filter((route) => route.path === probePath).map((route) => route.owner);

    expect(owners).toHaveLength(1);
  });

  it.each(PROBE_PATHS)('marks GET %s as @Public() so the TenantGuard lets probes through', (probePath) => {
    const matches = routes.filter((route) => route.path === probePath);

    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((route) => route.isPublic)).toBe(true);
  });
});
