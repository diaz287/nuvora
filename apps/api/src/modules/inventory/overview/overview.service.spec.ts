import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { OverviewService } from './overview.service';

describe('OverviewService', () => {
  let service: OverviewService;

  const mockTx = {
    $queryRaw: jest.fn(),
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    warehouse: {
      findFirst: jest.fn(),
    },
    stockMovement: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OverviewService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OverviewService>(OverviewService);
    mockPrisma.$transaction.mockImplementation(
      (
        arg: ((tx: typeof mockTx) => Promise<unknown>) | Promise<unknown>[],
        _opts?: { isolationLevel?: Prisma.TransactionIsolationLevel },
      ) => {
        if (typeof arg === 'function') return arg(mockTx);
        return Promise.all(arg);
      },
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns overview KPIs inside a RepeatableRead transaction', async () => {
    mockTx.$queryRaw.mockResolvedValue([
      {
        totalProducts: 3,
        totalVariants: 5,
        totalWarehouses: 2,
        totalStock: '42.500',
        lowStockCount: 1,
        outOfStockCount: 2,
      },
    ]);

    const res = await service.getOverview('org-1');

    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
    expect(res).toEqual({
      totalProducts: 3,
      totalVariants: 5,
      totalStock: '42.500',
      totalWarehouses: 2,
      lowStockCount: 1,
      outOfStockCount: 2,
    });
  });

  it('returns zeroed KPIs when organization has no inventory data', async () => {
    mockTx.$queryRaw.mockResolvedValue([]);

    const res = await service.getOverview('org-empty');

    expect(res).toEqual({
      totalProducts: 0,
      totalVariants: 0,
      totalStock: '0.000',
      totalWarehouses: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    });
  });

  it('rejects foreign warehouse filter on stock alerts with 404', async () => {
    mockPrisma.warehouse.findFirst.mockResolvedValue(null);

    await expect(
      service.getStockAlerts('org-1', {
        warehouseId: 'wh-other-org',
        page: 1,
        limit: 20,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('formats warehouse summary without mixing org-level minStock thresholds', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        warehouseId: 'wh-1',
        warehouseName: 'Gudang Utama',
        warehouseCode: 'MAIN',
        warehouseStatus: 'ACTIVE',
        variantCountWithStock: 2,
        trackedVariantCount: 3,
        zeroBalanceVariantCount: 1,
        totalOnHand: '15.250',
      },
    ]);

    const res = await service.getWarehouseSummary('org-1');

    expect(res).toEqual({
      items: [
        {
          warehouseId: 'wh-1',
          warehouseName: 'Gudang Utama',
          warehouseCode: 'MAIN',
          status: 'ACTIVE',
          variantCountWithStock: 2,
          trackedVariantCount: 3,
          zeroBalanceVariantCount: 1,
          totalOnHand: '15.250',
        },
      ],
    });
  });
});
