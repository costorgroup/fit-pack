import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { AppException } from '../exceptions/app.exception.js';
import { type TApiErrorCode } from '../exceptions/error-codes.js';
import { DEFAULT_ERROR_MESSAGES } from '../exceptions/error-messages.js';
import { type ErrorResponseDto } from '../exceptions/error-response.dto.js';

const STATUS_TO_CODE: Partial<Record<number, TApiErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_FAILED',
  [HttpStatus.UNAUTHORIZED]: 'AUTH_REQUIRED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'VALIDATION_FAILED',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'VALIDATION_FAILED',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

/**
 * Unique violations (Prisma P2002) and our integrity triggers (SQLSTATE 23001
 * `restrict_violation`) are conflicts with current state, not server errors.
 */
const isDatabaseConflict = (exception: unknown): boolean => {
  if (!exception || typeof exception !== 'object') return false;
  const e = exception as { code?: unknown; message?: unknown; meta?: unknown };
  if (e.code === 'P2002') return true;
  const text = `${String(e.message ?? '')} ${JSON.stringify(e.meta ?? {})}`;
  return /\b23001\b|restrict_violation|append-only|cannot be edited|cannot change|Invalid recipe version transition/.test(
    text,
  );
};

/**
 * Single place mapping every thrown error to the documented error envelope. Framework and
 * unknown errors never leak internal messages, stack traces or ORM details to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const requestId = req.requestId ?? randomUUID();
    const body = this.toBody(exception, requestId);

    if (body.statusCode >= 500) {
      this.logger.error(
        `${req.method} ${req.originalUrl} -> ${body.statusCode} [${requestId}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    res.status(body.statusCode).json(body);
  }

  toBody(exception: unknown, requestId: string): ErrorResponseDto {
    if (exception instanceof AppException) {
      return {
        statusCode: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        ...(exception.fieldErrors ? { fieldErrors: exception.fieldErrors } : {}),
        requestId,
      };
    }
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const code =
        STATUS_TO_CODE[statusCode] ?? (statusCode >= 500 ? 'INTERNAL_ERROR' : 'CONFLICT');
      return { statusCode, code, message: DEFAULT_ERROR_MESSAGES[code], requestId };
    }
    if (isDatabaseConflict(exception)) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: 'CONFLICT',
        message: DEFAULT_ERROR_MESSAGES.CONFLICT,
        requestId,
      };
    }
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR,
      requestId,
    };
  }
}
