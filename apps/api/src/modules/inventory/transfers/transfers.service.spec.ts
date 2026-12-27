import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  Prisma,
  ProductStatus,
  ProductVariantStatus,
  StockMovementType,
  StockTransferStatus,
  WarehouseStatus,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { StockEngineService } from '../stock/stock-engine.service';
import { StockIdempotencyService } from '../stock/stock-idempotency.service';
import { TransfersService } from './transfers.service';

describe('TransfersService', () => {
  let service: TransfersService;

  const mockTx = {
    $queryRaw: jest.fn(),
    warehouse: {
      findMany: jest.fn(),
    },
    productVariant: {
      findFirst: jest.fn(),
    },
    stockTransfer: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    stockTransferItem: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    stockTransfer: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  const mockEngine = {
    parsePositiveQuantity: jest.fn((raw: string) => new Prisma.Decimal(raw)),
    applyMovements: jest.fn(),
  };

  const mockIdempotency = {
    normalizeKey: jest.fn((k?: string) => k?.trim()),
    hashRequest: jest.fn(() => 'hash-123'),
    claimOrReplay: jest.fn(),
    saveResponse: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransfersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StockEngineService, useValue: mockEngine },
        { provide: StockIdempotencyService, useValue: mockIdempotency },
      ],
    }).compile();

    service = module.get<TransfersService>(TransfersService);
    mockPrisma.$transaction.mockImplementation(
      (arg: ((tx: typeof mockTx) => Promise<unknown>) | Promise<unknown>[]) => {
        if (typeof arg === 'function') return arg(mockTx);
        return Promise.all(arg);
      },
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rejects creating a transfer with the same source and destination warehouse', async () => {
    await expect(
      service.create('org-1', 'user-1', {
        sourceWarehouseId: 'wh-1',
        destinationWarehouseId: 'wh-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects adding an archived variant to a draft transfer', async () => {
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'trf-1',
        organizationId: 'org-1',
        sourceWarehouseId: 'wh-1',
        destinationWarehouseId: 'wh-2',
        referenceNumber: 'TRF-1',
        status: StockTransferStatus.DRAFT,
        note: null,
      },
    ]);
    mockTx.productVariant.findFirst.mockResolvedValue({
      id: 'var-1',
      sku: 'SKU-ARCH',
      status: ProductVariantStatus.ARCHIVED,
      product: { status: ProductStatus.ACTIVE, deletedAt: null },
    });

    await expect(
      service.addItem('org-1', 'trf-1', {
        variantId: 'var-1',
        quantity: '2.000',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects completing a transfer without Idempotency-Key', async () => {
    await expect(
      service.complete('org-1', 'user-1', 'trf-1', undefined),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects completing an empty transfer', async () => {
    mockIdempotency.claimOrReplay.mockResolvedValue({
      claimed: true,
      keyId: 'key-1',
    });
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'trf-1',
        organizationId: 'org-1',
        sourceWarehouseId: 'wh-1',
        destinationWarehouseId: 'wh-2',
        referenceNumber: 'TRF-1',
        status: StockTransferStatus.DRAFT,
        note: null,
      },
    ]);
    mockTx.stockTransferItem.findMany.mockResolvedValue([]);

    await expect(
      service.complete('org-1', 'user-1', 'trf-1', 'idem-1'),
    ).rejects.toThrow(BadRequestException);
    expect(mockEngine.applyMovements).not.toHaveBeenCalled();
  });

  it('delegates completion movements to StockEngineService using existingTx (2 movements per item)', async () => {
    mockIdempotency.claimOrReplay.mockResolvedValue({
      claimed: true,
      keyId: 'key-1',
    });
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'trf-1',
        organizationId: 'org-1',
        sourceWarehouseId: 'wh-src',
        destinationWarehouseId: 'wh-dst',
        referenceNumber: 'TRF-100',
        status: StockTransferStatus.DRAFT,
        note: 'Restock branch',
      },
    ]);
    mockTx.stockTransferItem.findMany.mockResolvedValue([
      {
        id: 'item-1',
        variantId: 'var-1',
        quantity: new Prisma.Decimal('3.500'),
      },
    ]);
    mockEngine.applyMovements.mockResolvedValue({
      movements: [{ id: 'm1' }, { id: 'm2' }],
      balances: [{ id: 'b1' }, { id: 'b2' }],
      replayed: false,
    });
    mockTx.stockTransfer.update.mockResolvedValue({
      id: 'trf-1',
      organizationId: 'org-1',
      sourceWarehouseId: 'wh-src',
      destinationWarehouseId: 'wh-dst',
      referenceNumber: 'TRF-100',
      status: StockTransferStatus.COMPLETED,
      note: 'Restock branch',
      createdById: 'user-1',
      createdAt: new Date('2026-12-27T00:00:00.000Z'),
      completedAt: new Date('2026-12-27T00:05:00.000Z'),
      sourceWarehouse: {
        id: 'wh-src',
        name: 'Main',
        code: 'MAIN',
        status: WarehouseStatus.ACTIVE,
      },
      destinationWarehouse: {
        id: 'wh-dst',
        name: 'Branch',
        code: 'BR',
        status: WarehouseStatus.ACTIVE,
      },
      createdBy: { id: 'user-1', name: 'Owner', email: 'o@nuvora.test' },
      items: [],
    });

    const res = await service.complete('org-1', 'user-1', 'trf-1', 'idem-1');

    expect(mockEngine.applyMovements).toHaveBeenCalledWith(
      {
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_TRANSFER',
        movements: [
          expect.objectContaining({
            warehouseId: 'wh-src',
            variantId: 'var-1',
            type: StockMovementType.TRANSFER_OUT,
            quantity: '3.500',
            transferItemId: 'item-1',
            referenceType: 'STOCK_TRANSFER',
            referenceId: 'TRF-100',
          }),
          expect.objectContaining({
            warehouseId: 'wh-dst',
            variantId: 'var-1',
            type: StockMovementType.TRANSFER_IN,
            quantity: '3.500',
            transferItemId: 'item-1',
            referenceType: 'STOCK_TRANSFER',
            referenceId: 'TRF-100',
          }),
        ],
      },
      mockTx,
    );
    expect(mockIdempotency.saveResponse).toHaveBeenCalled();
    expect(res.replayed).toBe(false);
    expect(res.transfer.status).toBe(StockTransferStatus.COMPLETED);
  });

  it('rejects cancelling a completed transfer', async () => {
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'trf-1',
        organizationId: 'org-1',
        sourceWarehouseId: 'wh-1',
        destinationWarehouseId: 'wh-2',
        referenceNumber: 'TRF-1',
        status: StockTransferStatus.COMPLETED,
        note: null,
      },
    ]);

    await expect(service.cancel('org-1', 'trf-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when transfer belongs to another organization', async () => {
    mockPrisma.stockTransfer.findFirst.mockResolvedValue(null);

    await expect(service.findOne('org-1', 'trf-other')).rejects.toThrow(
      NotFoundException,
    );
  });
});
