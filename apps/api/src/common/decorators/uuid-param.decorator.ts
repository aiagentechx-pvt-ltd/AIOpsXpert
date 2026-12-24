import { BadRequestException, Param, ParseUUIDPipe } from '@nestjs/common';

/** Refuses anything but a uuid with 400, and names the parameter. */
export function createUuidPipe(name: string): ParseUUIDPipe {
  return new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException(`${name} must be a uuid`) });
}

/** Like `@Param(name)`, for an id the database stores as a uuid. */
export function UuidParam(name: string): ParameterDecorator {
  return Param(name, createUuidPipe(name));
}
