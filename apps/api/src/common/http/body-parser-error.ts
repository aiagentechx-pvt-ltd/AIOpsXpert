import { HttpStatus } from '@nestjs/common';

interface ErrorAnswer {
  status: HttpStatus;
  errorCode: string;
  intlCode: string;
  message: string;
}

/** What the body parser of Express adds to an error, and what an error of Node's `zlib` has. */
interface BodyParserError {
  type?: unknown;
  status?: unknown;
  expose?: unknown;
  errno?: unknown;
  code?: unknown;
}

const UNSUPPORTED: ErrorAnswer = {
  status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  errorCode: 'UNSUPPORTED_MEDIA_TYPE',
  intlCode: 'ERROR_UNSUPPORTED_MEDIA_TYPE',
  message: 'The character set or encoding of the request body is not supported',
};

const ANSWER_BY_TYPE = new Map<unknown, ErrorAnswer>([
  [
    'entity.too.large',
    {
      status: HttpStatus.PAYLOAD_TOO_LARGE,
      errorCode: 'PAYLOAD_TOO_LARGE',
      intlCode: 'ERROR_PAYLOAD_TOO_LARGE',
      message: 'The request body is too large',
    },
  ],
  ['charset.unsupported', UNSUPPORTED],
  ['encoding.unsupported', UNSUPPORTED],
]);

const NOT_UNPACKED: ErrorAnswer = {
  status: HttpStatus.BAD_REQUEST,
  errorCode: 'VALIDATION_ERROR',
  intlCode: 'ERROR_VALIDATION',
  message: 'The request body cannot be unpacked',
};

/** The answer to a request whose body was refused before it was parsed. Undefined for every other error. */
export function answerToBodyParserError(error: BodyParserError): ErrorAnswer | undefined {
  return isUnpackingError(error) ? NOT_UNPACKED : ANSWER_BY_TYPE.get(error.type);
}

/**
 * The parser gives this error no type: it passes on the one of `zlib`, with `status` and `expose` added.
 * All the marks are checked, so that an error of the application with a status of its own is not taken for it.
 */
function isUnpackingError({ type, status, expose, errno, code }: BodyParserError): boolean {
  const isFromZlib = typeof errno === 'number' && typeof code === 'string';
  return isFromZlib && type === undefined && status === HttpStatus.BAD_REQUEST && expose === true;
}
