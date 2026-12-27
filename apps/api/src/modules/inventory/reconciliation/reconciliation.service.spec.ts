import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { ReconciliationService } from './reconciliation.service';

describe('ReconciliationService', () => {
  let service: ReconciliationService;

  const mockTx = {
    $queryRaw: jest.fn(),
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    productVariant: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconciliationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ReconciliationService>(ReconciliationService);
    mockPrisma.$transaction.mockImplementation(
      (
        cb: (tx: typeof mockTx) => Promise<unknown>,
        _opts?: { isolationLevel?: Prisma.TransactionIsolationLevel },
      ) => cb(mockTx),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('executes reconciliation inside a RepeatableRead transaction and formats pagination', async () => {
    mockTx.$queryRaw
      .mockResolvedValueOnce([{ total: 2 }])
      .mockResolvedValueOnce([
        {
          warehouseId: 'wh-1',
          warehouseName: 'Gudang Utama',
          variantId: 'var-1',
          variantName: 'Default',
          sku: 'SKU-1',
          onHand: '25.000',
          ledgerBalance: '25.000',
          difference: '0.000',
          status: 'MATCH',
        },
      ]);

    const res = await service.reconcile('org-1', { page: 1, limit: 1 });

    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
    expect(res).toEqual({
      items: [
        {
          warehouseId: 'wh-1',
          warehouseName: 'Gudang Utama',
          variantId: 'var-1',
          variantName: 'Default',
          sku: 'SKU-1',
          onHand: '25.000',
          ledgerBalance: '25.000',
          difference: '0.000',
          status: 'MATCH',
        },
      ],
      pagination: {
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      },
    });
  });

  it('returns empty items and totalPages 0 when no balance or movement rows exist', async () => {
    mockTx.$queryRaw
      .mockResolvedValueOnce([{ total: 0 }])
      .mockResolvedValueOnce([]);

    const res = await service.reconcile('org-1', { page: 1, limit: 20 });

    expect(res).toEqual({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });
  });

  it('throws NotFoundException when reconciling a variant outside the active organization', async () => {
    mockPrisma.productVariant.findFirst.mockResolvedValue(null);

    await expect(
      service.reconcileVariant('org-1', 'var-other-org', {
        page: 1,
        limit: 20,
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.productVariant.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'var-other-org',
        organizationId: 'org-1',
        deletedAt: null,
      },
      select: { id: true },
    });
  });

  it('reconciles variant across warehouses when variant belongs to the organization', async () => {
    mockPrisma.productVariant.findFirst.mockResolvedValue({ id: 'var-1' });
    mockTx.$queryRaw
      .mockResolvedValueOnce([{ total: 1 }])
      .mockResolvedValueOnce([
        {
          warehouseId: 'wh-1',
          warehouseName: 'Main',
          variantId: 'var-1',
          variantName: 'Default',
          sku: 'SKU-1',
          onHand: '10.000',
          ledgerBalance: '8.500',
          difference: '1.500',
          status: 'MISMATCH',
        },
      ]);

    const res = await service.reconcileVariant('org-1', 'var-1', {
      page: 1,
      limit: 20,
      status: 'MISMATCH',
    });

    expect(res.items).toHaveLength(1);
    expect(res.items[0].status).toBe('MISMATCH');
    expect(res.items[0].difference).toBe('1.500');
  });
});
