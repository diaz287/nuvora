import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, StockMovementType, WarehouseStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { MovementsService } from './movements.service';

describe('MovementsService', () => {
  let service: MovementsService;

  const mockPrisma = {
    $transaction: jest.fn(),
    stockMovement: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovementsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MovementsService>(MovementsService);
    mockPrisma.$transaction.mockImplementation((ops: Promise<unknown>[]) =>
      Promise.all(ops),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rejects startDate greater than endDate', async () => {
    await expect(
      service.findAll('org-1', {
        page: 1,
        limit: 20,
        sort: 'createdAt',
        order: 'desc',
        startDate: '2026-12-28T00:00:00.000Z',
        endDate: '2026-12-27T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns formatted decimal strings and pagination scoped to organizationId', async () => {
    mockPrisma.stockMovement.findMany.mockResolvedValue([
      {
        id: 'mov-1',
        organizationId: 'org-1',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        transferItemId: null,
        type: StockMovementType.IN,
        quantityDelta: new Prisma.Decimal('5.500'),
        balanceBefore: new Prisma.Decimal('10.000'),
        balanceAfter: new Prisma.Decimal('15.500'),
        referenceType: 'MANUAL',
        referenceId: 'IN-001',
        note: 'Restock',
        createdById: 'user-1',
        createdAt: new Date('2026-12-27T00:00:00.000Z'),
        warehouse: {
          id: 'wh-1',
          name: 'Main',
          code: 'MAIN',
          status: WarehouseStatus.ACTIVE,
        },
        variant: {
          id: 'var-1',
          name: 'Default',
          sku: 'SKU-1',
          barcode: null,
          product: { id: 'prod-1', name: 'Item', baseUnit: 'pcs' },
        },
        createdBy: {
          id: 'user-1',
          name: 'Owner',
          email: 'owner@nuvora.test',
          avatarUrl: null,
        },
        transferItem: null,
      },
    ]);
    mockPrisma.stockMovement.count.mockResolvedValue(1);

    const res = await service.findAll('org-1', {
      page: 1,
      limit: 20,
      sort: 'createdAt',
      order: 'desc',
      warehouseId: 'wh-1',
      type: StockMovementType.IN,
    });

    expect(mockPrisma.stockMovement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-1',
          warehouseId: 'wh-1',
          type: StockMovementType.IN,
        }),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(res.items[0].quantityDelta).toBe('5.500');
    expect(res.items[0].balanceBefore).toBe('10.000');
    expect(res.items[0].balanceAfter).toBe('15.500');
    expect(res.items[0].transfer).toBeNull();
    expect(res.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
  });

  it('throws NotFoundException for movement outside organization', async () => {
    mockPrisma.stockMovement.findFirst.mockResolvedValue(null);

    await expect(service.findOne('org-1', 'mov-other-org')).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.stockMovement.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'mov-other-org',
          organizationId: 'org-1',
        },
      }),
    );
  });
});
