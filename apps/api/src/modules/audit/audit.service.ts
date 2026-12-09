import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const SECRET_KEYS = /password|token|secret|hash|code/i;

/** Removes secret-looking fields recursively before anything reaches the audit log. */
export const redact = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Date) return value;
  // Decimals (and anything else with toJSON) are stored as their JSON form, e.g. "0.9500".
  if (
    value &&
    typeof value === 'object' &&
    typeof (value as { toJSON?: unknown }).toJSON === 'function'
  ) {
    return (value as { toJSON: () => unknown }).toJSON();
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? '[redacted]' : redact(v)]),
    );
  }
  return value;
};

export type TAuditEntry = {
  action: string;
  entityType: string;
  entityId?: string | null;
  actorUserId: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
  request?: Request;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: TAuditEntry, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma;
    const json = (v: unknown) =>
      v === undefined
        ? undefined
        : v === null
          ? Prisma.JsonNull
          : (redact(v) as Prisma.InputJsonValue);
    await db.auditLog.create({
      data: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        // Acting for a household member: the signed-in owner did it (ADR 019).
        actorUserId: entry.request?.principal?.actingUserId ?? entry.actorUserId,
        before: json(entry.before),
        after: json(entry.after),
        reason: entry.reason ?? null,
        ip: entry.request?.ip ?? null,
        userAgent: entry.request?.header('user-agent')?.slice(0, 512) ?? null,
        requestId: entry.request?.requestId ?? null,
      },
    });
  }
}
