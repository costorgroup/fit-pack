import { describe, expect, it } from 'vitest';
import { redact } from './audit.service.js';

describe('redact', () => {
  it('removes secret-looking fields at any depth', () => {
    expect(
      redact({ email: 'a@b.rs', passwordHash: 'x', nested: { refreshToken: 'y', roles: ['A'] } }),
    ).toEqual({
      email: 'a@b.rs',
      passwordHash: '[redacted]',
      nested: { refreshToken: '[redacted]', roles: ['A'] },
    });
  });

  it('stores decimals as their JSON value (ingredient updates carry Prisma decimals)', async () => {
    const { Prisma } = await import('../../generated/prisma/client.js');
    expect(redact({ defaultEdibleYield: new Prisma.Decimal('0.95'), at: new Date(0) })).toEqual({
      defaultEdibleYield: '0.95',
      at: new Date(0),
    });
  });
});
