import { HttpException, HttpStatus } from '@nestjs/common';
import { type TApiErrorCode } from './error-codes.js';
import { DEFAULT_ERROR_MESSAGES } from './error-messages.js';

/** Domain/API error with a stable machine-readable code. */
export class AppException extends HttpException {
  constructor(
    readonly code: TApiErrorCode,
    status: HttpStatus,
    message: string = DEFAULT_ERROR_MESSAGES[code],
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super({ code, message, fieldErrors }, status);
  }
}
