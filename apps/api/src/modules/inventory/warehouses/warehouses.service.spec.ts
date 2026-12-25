import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { WarehouseStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { WarehousesService } from './warehouses.service';

describe('WarehousesService', () => {
  let service: WarehousesService;

  const mockTx = {
    warehouse: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    stockBalance: {
      findFirst: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    warehouse: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WarehousesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<WarehousesService>(WarehousesService);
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

  it('normalizes warehouse code to uppercase on create', async () => {
    mockPrisma.warehouse.findFirst.mockResolvedValue(null);
    mockPrisma.warehouse.create.mockResolvedValue({
      id: 'wh-1',
      name: 'Gudang Utama',
      code: 'WH-MAIN',
      status: WarehouseStatus.ACTIVE,
    });

    const result = await service.create('org-1', {
      name: '  Gudang Utama  ',
      code: '  wh-main  ',
    });

    expect(result.code).toBe('WH-MAIN');
    expect(mockPrisma.warehouse.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        name: 'Gudang Utama',
        code: 'WH-MAIN',
        status: WarehouseStatus.ACTIVE,
      }),
    });
  });

  it('rejects duplicate warehouse name within the same organization', async () => {
    mockPrisma.warehouse.findFirst.mockResolvedValueOnce({ id: 'wh-1' });

    await expect(
      service.create('org-1', { name: 'Gudang Utama' }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects duplicate warehouse code within the same organization', async () => {
    mockPrisma.warehouse.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'wh-1' });

    await expect(
      service.create('org-1', { name: 'Gudang Cabang', code: 'WH-MAIN' }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException when warehouse is outside organization', async () => {
    mockPrisma.warehouse.findFirst.mockResolvedValue(null);

    await expect(service.findOne('org-1', 'wh-other-org')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('blocks deactivation when warehouse holds positive stock', async () => {
    mockTx.warehouse.findFirst.mockResolvedValue({
      id: 'wh-1',
      name: 'Gudang Utama',
    });
    mockTx.stockBalance.findFirst.mockResolvedValue({ id: 'bal-1' });

    await expect(service.deactivate('org-1', 'wh-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('deactivates warehouse softly when it holds no positive stock', async () => {
    mockTx.warehouse.findFirst.mockResolvedValue({
      id: 'wh-1',
      name: 'Gudang Utama',
    });
    mockTx.stockBalance.findFirst.mockResolvedValue(null);
    mockTx.warehouse.update.mockResolvedValue({
      id: 'wh-1',
      status: WarehouseStatus.INACTIVE,
    });

    const result = await service.deactivate('org-1', 'wh-1');

    expect(result).toEqual({
      deactivated: true,
      id: 'wh-1',
      status: WarehouseStatus.INACTIVE,
    });
  });
});
