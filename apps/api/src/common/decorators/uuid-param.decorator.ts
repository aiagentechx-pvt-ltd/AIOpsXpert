import { BadRequestException, Param, ParseUUIDPipe } from '@nestjs/common';

export function malformedIdError(name: string): BadRequestException {
  return new BadRequestException(`${name} must be a uuid`);
}

/** Like `@Param(name)`, for an id the database stores as a uuid. Any other text is answered 400. */
export function UuidParam(name: string): ParameterDecorator {
  return Param(name, new ParseUUIDPipe({ exceptionFactory: () => malformedIdError(name) }));
}
