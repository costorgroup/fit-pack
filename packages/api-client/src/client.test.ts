import { describe, expect, it, vi } from 'vitest';
import { createApiClient, unwrap } from './client';
import { ApiError } from './errors';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('createApiClient auth handling', () => {
  it('identifies the client and sends the bearer token', async () => {
    const fetchMock = vi.fn(async (_req: Request) => json(200, { status: 'ok' }));
    const api = createApiClient({
      baseUrl: 'http://api.test/v1',
      client: 'mobile',
      getAccessToken: () => 'tok',
      fetch: fetchMock,
    });
    await api.GET('/v1/health');
    const req = fetchMock.mock.calls[0]![0];
    expect(req.headers.get('x-fp-client')).toBe('mobile');
    expect(req.headers.get('authorization')).toBe('Bearer tok');
    expect(req.url).toBe('http://api.test/v1/health');
  });

  it('refreshes once for concurrent 401s and retries with the new token', async () => {
    let token = 'old';
    const fetchMock = vi.fn(async (req: Request) =>
      req.headers.get('authorization') === 'Bearer new'
        ? json(200, { id: 'me' })
        : json(401, { code: 'AUTH_REQUIRED', message: 'x', statusCode: 401, requestId: 'r' }),
    );
    const refresh = vi.fn(async () => {
      token = 'new';
      return true;
    });
    const api = createApiClient({
      baseUrl: 'http://api.test/v1',
      getAccessToken: () => token,
      refresh,
      fetch: fetchMock,
    });
    const [a, b] = await Promise.all([api.GET('/v1/me'), api.GET('/v1/me')]);
    expect(a.response.status).toBe(200);
    expect(b.response.status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('reports an expired session when refresh fails, and never retries auth endpoints', async () => {
    const fetchMock = vi.fn(async () =>
      json(401, { code: 'AUTH_REQUIRED', message: 'x', statusCode: 401, requestId: 'r' }),
    );
    const onSessionExpired = vi.fn();
    const refresh = vi.fn(async () => false);
    const api = createApiClient({
      baseUrl: 'http://api.test/v1',
      refresh,
      onSessionExpired,
      fetch: fetchMock,
    });
    await api.GET('/v1/me');
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    await api.POST('/v1/auth/login', { body: { email: 'a@b.rs', password: 'x' } });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('unwrap', () => {
  it('throws ApiError with the server code', async () => {
    const promise = Promise.resolve({
      error: {
        statusCode: 422,
        code: 'ADDRESS_NOT_SERVICEABLE',
        message: 'Adresa je van zone dostave.',
        requestId: 'r',
      },
      response: new Response(null, { status: 422 }),
    });
    await expect(unwrap(promise)).rejects.toMatchObject({
      code: 'ADDRESS_NOT_SERVICEABLE',
      status: 422,
    });
    await expect(unwrap(promise)).rejects.toBeInstanceOf(ApiError);
  });
});
