import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';

function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    const entry = record[key];
    if (entry !== undefined) {
      sorted[key] = canonicalize(entry);
    }
  }
  return sorted;
}

export interface IdempotencyClaimResult<T> {
  claimed: boolean;
  keyId?: string;
  cachedResponse?: T;
}

@Injectable()
export class StockIdempotencyService {
  normalizeKey(rawKey?: string): string | undefined {
    if (rawKey === undefined) return undefined;
    const trimmed = rawKey.trim();
    if (!trimmed) {
      throw new BadRequestException('Idempotency key cannot be empty');
    }
    if (trimmed.length > 255) {
      throw new BadRequestException(
        'Idempotency key must be at most 255 characters',
      );
    }
    return trimmed;
  }

  hashRequest(operationType: string, payload: unknown): string {
    const canonical = JSON.stringify({
      operationType,
      payload: canonicalize(payload),
    });
    return createHash('sha256').update(canonical).digest('hex');
  }

  /**
   * Atomically attempts to claim an idempotency key inside an active Prisma transaction.
   *
   * PostgreSQL blocks a concurrent transaction on the unique index (organizationId, key)
   * until the first transaction commits or rolls back:
   * - If the first transaction commits with responsePayload, the second unblocks, reads it,
   *   validates requestHash, and replays the cached response (or throws 409 on hash mismatch).
   * - If the first transaction rolls back, no stale key remains and the second acquires it.
   */
  async claimOrReplay<T>(
    tx: Prisma.TransactionClient,
    organizationId: string,
    key: string,
    operationType: string,
    requestHash: string,
  ): Promise<IdempotencyClaimResult<T>> {
    const candidateId = randomUUID();

    const insertedCount = await tx.$executeRaw`
      INSERT INTO "inventory_idempotency_keys" (
        "id",
        "organizationId",
        "key",
        "requestHash",
        "operationType"
      )
      VALUES (${candidateId}, ${organizationId}, ${key}, ${requestHash}, ${operationType})
      ON CONFLICT ("organizationId", "key") DO NOTHING
    `;

    if (insertedCount === 1) {
      return {
        claimed: true,
        keyId: candidateId,
      };
    }

    const existing = await tx.inventoryIdempotencyKey.findUnique({
      where: {
        organizationId_key: {
          organizationId,
          key,
        },
      },
      select: {
        requestHash: true,
        operationType: true,
        responsePayload: true,
      },
    });

    if (!existing) {
      throw new ConflictException(
        'Idempotency key state could not be verified. Please retry.',
      );
    }

    if (
      existing.requestHash !== requestHash ||
      existing.operationType !== operationType
    ) {
      throw new ConflictException(
        'Idempotency key has already been used with a different request payload',
      );
    }

    return {
      claimed: false,
      cachedResponse: existing.responsePayload as T,
    };
  }

  async saveResponse(
    tx: Prisma.TransactionClient,
    organizationId: string,
    keyId: string,
    responsePayload: unknown,
  ): Promise<void> {
    await tx.inventoryIdempotencyKey.update({
      where: {
        id: keyId,
        organizationId,
      },
      data: {
        responsePayload: responsePayload as Prisma.InputJsonValue,
      },
    });
  }
}
