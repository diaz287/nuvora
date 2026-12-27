import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StockMovementType } from '@prisma/client';
import { StockEngineService } from './stock-engine.service';
import { StockOperationsService } from './stock-operations.service';

describe('StockOperationsService', () => {
  let service: StockOperationsService;

  const mockEngine = {
    applyMovements: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockOperationsService,
        { provide: StockEngineService, useValue: mockEngine },
      ],
    }).compile();

    service = module.get<StockOperationsService>(StockOperationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rejects mutation when Idempotency-Key header is missing or blank', async () => {
    await expect(
      service.recordStockIn('org-1', 'user-1', undefined, {
        warehouseId: 'wh-1',
        variantId: 'var-1',
        quantity: '5.000',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.recordStockOut('org-1', 'user-1', '   ', {
        warehouseId: 'wh-1',
        variantId: 'var-1',
        quantity: '2.000',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockEngine.applyMovements).not.toHaveBeenCalled();
  });

  it('delegates each operation to StockEngineService with the correct movement type', async () => {
    mockEngine.applyMovements.mockResolvedValue({
      movements: [{ id: 'mov-1' }],
      balances: [{ id: 'bal-1', onHand: '10.000' }],
      replayed: false,
    });

    await service.recordOpening('org-1', 'user-1', 'k-open', {
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: '10.000',
    });
    expect(mockEngine.applyMovements).toHaveBeenLastCalledWith({
      organizationId: 'org-1',
      createdById: 'user-1',
      operationType: 'OPENING',
      idempotencyKey: 'k-open',
      movements: [
        expect.objectContaining({
          type: StockMovementType.OPENING,
          quantity: '10.000',
          referenceType: 'MANUAL',
        }),
      ],
    });

    await service.recordStockIn('org-1', 'user-1', 'k-in', {
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: '5.250',
      referenceType: 'PO',
      referenceId: 'PO-1',
      note: 'Restock',
    });
    expect(mockEngine.applyMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({
        operationType: 'STOCK_IN',
        idempotencyKey: 'k-in',
        movements: [
          expect.objectContaining({
            type: StockMovementType.IN,
            quantity: '5.250',
            referenceType: 'PO',
            referenceId: 'PO-1',
            note: 'Restock',
          }),
        ],
      }),
    );

    await service.recordStockOut('org-1', 'user-1', 'k-out', {
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: '2.000',
    });
    expect(mockEngine.applyMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({
        operationType: 'STOCK_OUT',
        movements: [expect.objectContaining({ type: StockMovementType.OUT })],
      }),
    );

    await service.recordAdjustmentIn('org-1', 'user-1', 'k-adj-in', {
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: '1.500',
      note: 'Stock opname plus',
    });
    expect(mockEngine.applyMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({
        operationType: 'ADJUSTMENT_IN',
        movements: [
          expect.objectContaining({
            type: StockMovementType.ADJUSTMENT_IN,
            note: 'Stock opname plus',
          }),
        ],
      }),
    );

    await service.recordAdjustmentOut('org-1', 'user-1', 'k-adj-out', {
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: '0.500',
      note: 'Damaged unit',
    });
    expect(mockEngine.applyMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({
        operationType: 'ADJUSTMENT_OUT',
        movements: [
          expect.objectContaining({
            type: StockMovementType.ADJUSTMENT_OUT,
            note: 'Damaged unit',
          }),
        ],
      }),
    );
  });
});
