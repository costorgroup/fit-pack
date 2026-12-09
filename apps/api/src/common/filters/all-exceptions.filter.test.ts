import { BadRequestException, HttpStatus, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AppException } from '../exceptions/app.exception.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

const filter = new AllExceptionsFilter();

describe('AllExceptionsFilter.toBody', () => {
  it('preserves AppException code, message and field errors', () => {
    const body = filter.toBody(
      new AppException('CUTOFF_PASSED', HttpStatus.CONFLICT, undefined, { date: ['x'] }),
      'req-1',
    );
    expect(body).toEqual({
      statusCode: 409,
      code: 'CUTOFF_PASSED',
      message: 'Rok za izmenu je istekao.',
      fieldErrors: { date: ['x'] },
      requestId: 'req-1',
    });
  });

  it('maps framework exceptions to stable codes without leaking their messages', () => {
    const body = filter.toBody(new NotFoundException('Cannot GET /secret-internal'), 'req-2');
    expect(body.code).toBe('NOT_FOUND');
    expect(body.message).not.toContain('secret-internal');
    expect(filter.toBody(new BadRequestException(), 'r').code).toBe('VALIDATION_FAILED');
  });

  it('hides unknown errors behind INTERNAL_ERROR', () => {
    const body = filter.toBody(new Error('relation "user" does not exist'), 'req-3');
    expect(body.statusCode).toBe(500);
    expect(body.code).toBe('INTERNAL_ERROR');
    expect(body.message).not.toContain('relation');
  });
});
