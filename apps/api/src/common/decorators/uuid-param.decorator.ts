import { BadRequestException, Param, ParseUUIDPipe } from '@nestjs/common';

/** Refuses anything but a uuid with 400, and names the parameter. An optional one may be missing. */
export function createUuidPipe(name: string, { optional = false } = {}): ParseUUIDPipe {
  return new ParseUUIDPipe({ optional, exceptionFactory: () => new BadRequestException(`${name} must be a uuid`) });
}

/** Like `@Param(name)`, for an id the database stores as a uuid. */
export function UuidParam(name: string): ParameterDecorator {
  return Param(name, createUuidPipe(name));
}
