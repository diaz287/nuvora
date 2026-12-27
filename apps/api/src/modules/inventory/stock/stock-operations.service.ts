import { BadRequestException, Injectable } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { StockEngineService } from './stock-engine.service';
import type { ApplyStockMovementsResult } from './stock.types';
import { StockOperationDto } from './dto/stock-operation.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';

export interface StockOperationResult {
  movement: ApplyStockMovementsResult['movements'][number];
  balance: ApplyStockMovementsResult['balances'][number];
  replayed: boolean;
}

@Injectable()
export class StockOperationsService {
  constructor(private readonly stockEngine: StockEngineService) {}

  private requireIdempotencyKey(rawKey?: string): string {
    const trimmed = rawKey?.trim();
    if (!trimmed) {
      throw new BadRequestException('Idempotency-Key header is required');
    }
    return trimmed;
  }

  private async executeSingleMovement(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    operationType: string,
    type: StockMovementType,
    dto: StockOperationDto | StockAdjustmentDto,
  ): Promise<StockOperationResult> {
    const normalizedKey = this.requireIdempotencyKey(idempotencyKey);

    const result = await this.stockEngine.applyMovements({
      organizationId,
      createdById: userId,
      operationType,
      idempotencyKey: normalizedKey,
      movements: [
        {
          warehouseId: dto.warehouseId,
          variantId: dto.variantId,
          type,
          quantity: dto.quantity,
          referenceType: dto.referenceType?.trim() || 'MANUAL',
          referenceId: dto.referenceId?.trim() || null,
          note: dto.note?.trim() || null,
        },
      ],
    });

    return {
      movement: result.movements[0],
      balance: result.balances[0],
      replayed: result.replayed,
    };
  }

  recordOpening(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: StockOperationDto,
  ): Promise<StockOperationResult> {
    return this.executeSingleMovement(
      organizationId,
      userId,
      idempotencyKey,
      'OPENING',
      StockMovementType.OPENING,
      dto,
    );
  }

  recordStockIn(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: StockOperationDto,
  ): Promise<StockOperationResult> {
    return this.executeSingleMovement(
      organizationId,
      userId,
      idempotencyKey,
      'STOCK_IN',
      StockMovementType.IN,
      dto,
    );
  }

  recordStockOut(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: StockOperationDto,
  ): Promise<StockOperationResult> {
    return this.executeSingleMovement(
      organizationId,
      userId,
      idempotencyKey,
      'STOCK_OUT',
      StockMovementType.OUT,
      dto,
    );
  }

  recordAdjustmentIn(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: StockAdjustmentDto,
  ): Promise<StockOperationResult> {
    return this.executeSingleMovement(
      organizationId,
      userId,
      idempotencyKey,
      'ADJUSTMENT_IN',
      StockMovementType.ADJUSTMENT_IN,
      dto,
    );
  }

  recordAdjustmentOut(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: StockAdjustmentDto,
  ): Promise<StockOperationResult> {
    return this.executeSingleMovement(
      organizationId,
      userId,
      idempotencyKey,
      'ADJUSTMENT_OUT',
      StockMovementType.ADJUSTMENT_OUT,
      dto,
    );
  }
}
