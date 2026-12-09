import { describe, expect, it } from 'vitest';
import { ApiError, stripVersionPrefix } from './index';

describe('stripVersionPrefix', () => {
  it('removes a trailing version segment and slashes', () => {
    expect(stripVersionPrefix('http://localhost:4000/v1')).toBe('http://localhost:4000');
    expect(stripVersionPrefix('http://localhost:4000/v1/')).toBe('http://localhost:4000');
    expect(stripVersionPrefix('https://api.example.rs')).toBe('https://api.example.rs');
  });
});

describe('ApiError', () => {
  it('parses the API error envelope', () => {
    const error = new ApiError(409, {
      statusCode: 409,
      code: 'CUTOFF_PASSED',
      message: 'Rok za izmenu je istekao.',
      requestId: 'req-1',
    });
    expect(error.code).toBe('CUTOFF_PASSED');
    expect(error.message).toBe('Rok za izmenu je istekao.');
    expect(error.requestId).toBe('req-1');
  });

  it('degrades safely for unknown bodies', () => {
    const error = new ApiError(502, '<html>Bad gateway</html>');
    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.message).toBe('HTTP 502');
  });
});
