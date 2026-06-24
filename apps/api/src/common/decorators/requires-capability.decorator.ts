import { SetMetadata } from '@nestjs/common';
import { Capability } from '@aiopsxpert/domain';

export const REQUIRES_CAPABILITY_KEY = 'requires_capability';

/**
 * Marks a controller or handler as gated on a tenant capability.
 *
 * Pass a single capability when the route belongs to one module
 * (e.g. `@RequiresCapability(CAPABILITY.OEE)`) or an array to allow
 * the route through if ANY of the listed capabilities is enabled
 * (used by unified scan endpoints that serve qr/nfc/rfid).
 *
 * Routes without this decorator are always allowed.
 */
export const RequiresCapability = (capability: Capability | Capability[]) =>
  SetMetadata(REQUIRES_CAPABILITY_KEY, capability);
