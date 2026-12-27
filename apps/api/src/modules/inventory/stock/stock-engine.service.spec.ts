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
  WarehouseStatus,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { StockEngineService } from './stock-engine.service';
import { StockIdempotencyService } from './stock-idempotency.service';

describe('StockEngineService', () => {
  let service: StockEngineService;
  let idempotency: StockIdempotencyService;

  const mockTx = {
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    membership: {
      findUnique: jest.fn(),
    },
    warehouse: {
      findMany: jest.fn(),
    },
    productVariant: {
      findMany: jest.fn(),
    },
    stockBalance: {
      update: jest.fn(),
    },
    stockMovement: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    inventoryIdempotencyKey: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockEngineService,
        StockIdempotencyService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<StockEngineService>(StockEngineService);
    idempotency = module.get<StockIdempotencyService>(StockIdempotencyService);

    mockPrisma.$transaction.mockImplementation(
      (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rejects non-positive or invalid decimal quantities', async () => {
    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.IN,
            quantity: '0',
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.IN,
            quantity: '-5',
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.IN,
            quantity: '1.2345',
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes deterministic SHA-256 hashes regardless of object key order', () => {
    const hashA = idempotency.hashRequest('STOCK_IN', {
      b: '2',
      a: { y: 1, x: 'ok' },
    });
    const hashB = idempotency.hashRequest('STOCK_IN', {
      a: { x: 'ok', y: 1 },
      b: '2',
    });
    expect(hashA).toBe(hashB);
  });

  it('rejects stock-out when balance would become negative', async () => {
    mockTx.membership.findUnique.mockResolvedValue({ id: 'mem-1' });
    mockTx.warehouse.findMany.mockResolvedValue([
      { id: 'wh-1', name: 'Main', status: WarehouseStatus.ACTIVE },
    ]);
    mockTx.productVariant.findMany.mockResolvedValue([
      {
        id: 'var-1',
        sku: 'SKU-1',
        status: ProductVariantStatus.ACTIVE,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
    ]);
    mockTx.$executeRaw.mockResolvedValue(1);
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'bal-1',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        onHand: new Prisma.Decimal('5.000'),
      },
    ]);

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_OUT',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.OUT,
            quantity: '7.000',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockTx.stockMovement.create).not.toHaveBeenCalled();
    expect(mockTx.stockBalance.update).not.toHaveBeenCalled();
  });

  it('rejects movements for foreign or missing warehouse', async () => {
    mockTx.membership.findUnique.mockResolvedValue({ id: 'mem-1' });
    mockTx.warehouse.findMany.mockResolvedValue([]);

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_IN',
        movements: [
          {
            warehouseId: 'wh-foreign',
            variantId: 'var-1',
            type: StockMovementType.IN,
            quantity: '5',
          },
        ],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('applies decimal arithmetic accurately without floating point drift (0.1 + 0.2 = 0.3)', async () => {
    mockTx.membership.findUnique.mockResolvedValue({ id: 'mem-1' });
    mockTx.warehouse.findMany.mockResolvedValue([
      { id: 'wh-1', name: 'Main', status: WarehouseStatus.ACTIVE },
    ]);
    mockTx.productVariant.findMany.mockResolvedValue([
      {
        id: 'var-1',
        sku: 'SKU-DEC',
        status: ProductVariantStatus.ACTIVE,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
    ]);
    mockTx.$executeRaw.mockResolvedValue(1);
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'bal-1',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        onHand: new Prisma.Decimal('0.100'),
      },
    ]);
    mockTx.stockMovement.create.mockImplementation(
      ({ data }: { data: Prisma.StockMovementUncheckedCreateInput }) => ({
        id: 'mov-1',
        ...data,
        quantityDelta: new Prisma.Decimal(data.quantityDelta.toString()),
        balanceBefore: new Prisma.Decimal(data.balanceBefore.toString()),
        balanceAfter: new Prisma.Decimal(data.balanceAfter.toString()),
        createdAt: new Date('2026-12-25T00:00:00.000Z'),
      }),
    );
    mockTx.stockBalance.update.mockImplementation(
      ({ data }: { data: { onHand: Prisma.Decimal } }) => ({
        id: 'bal-1',
        organizationId: 'org-1',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        onHand: data.onHand,
      }),
    );

    const res = await service.applyMovements({
      organizationId: 'org-1',
      createdById: 'user-1',
      operationType: 'STOCK_IN',
      movements: [
        {
          warehouseId: 'wh-1',
          variantId: 'var-1',
          type: StockMovementType.IN,
          quantity: '0.200',
        },
      ],
    });

    expect(res.balances[0].onHand).toBe('0.300');
    expect(res.movements[0].balanceBefore).toBe('0.100');
    expect(res.movements[0].quantityDelta).toBe('0.200');
    expect(res.movements[0].balanceAfter).toBe('0.300');
  });

  it('replays cached response for matching idempotency key and hash', async () => {
    const cached = {
      movements: [],
      balances: [
        {
          id: 'bal-1',
          organizationId: 'org-1',
          warehouseId: 'wh-1',
          variantId: 'var-1',
          onHand: '10.000',
        },
      ],
      replayed: false,
    };
    const expectedHash = idempotency.hashRequest('STOCK_IN', [
      {
        warehouseId: 'wh-1',
        variantId: 'var-1',
        type: StockMovementType.IN,
        quantity: '10.000',
        transferItemId: null,
        referenceType: null,
        referenceId: null,
        note: null,
      },
    ]);

    mockTx.$executeRaw.mockResolvedValue(0);
    mockTx.inventoryIdempotencyKey.findUnique.mockResolvedValue({
      requestHash: expectedHash,
      operationType: 'STOCK_IN',
      responsePayload: cached,
    });

    const result = await service.applyMovements({
      organizationId: 'org-1',
      createdById: 'user-1',
      operationType: 'STOCK_IN',
      idempotencyKey: 'idem-1',
      movements: [
        {
          warehouseId: 'wh-1',
          variantId: 'var-1',
          type: StockMovementType.IN,
          quantity: '10',
        },
      ],
    });

    expect(result.replayed).toBe(true);
    expect(result.balances).toEqual(cached.balances);
    expect(mockTx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('throws 409 when reusing idempotency key with a different payload', async () => {
    mockTx.$executeRaw.mockResolvedValue(0);
    mockTx.inventoryIdempotencyKey.findUnique.mockResolvedValue({
      requestHash: 'different-hash',
      operationType: 'STOCK_IN',
      responsePayload: {},
    });

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'STOCK_IN',
        idempotencyKey: 'idem-1',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.IN,
            quantity: '20',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('locks multi-row balances in deterministic sorted (warehouseId, variantId) order', async () => {
    mockTx.membership.findUnique.mockResolvedValue({ id: 'mem-1' });
    mockTx.warehouse.findMany.mockResolvedValue([
      { id: 'wh-a', name: 'A', status: WarehouseStatus.ACTIVE },
      { id: 'wh-b', name: 'B', status: WarehouseStatus.ACTIVE },
    ]);
    mockTx.productVariant.findMany.mockResolvedValue([
      {
        id: 'var-1',
        sku: 'S1',
        status: ProductVariantStatus.ACTIVE,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
      {
        id: 'var-2',
        sku: 'S2',
        status: ProductVariantStatus.ACTIVE,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
    ]);
    mockTx.$executeRaw.mockResolvedValue(1);
    const lockedOrder: string[] = [];
    mockTx.$queryRaw.mockImplementation((_strings: TemplateStringsArray, ...vals: unknown[]) => {
      const whId = vals[1] as string;
      const varId = vals[2] as string;
      lockedOrder.push(`${whId}:${varId}`);
      return Promise.resolve([
        {
          id: `bal-${whId}-${varId}`,
          warehouseId: whId,
          variantId: varId,
          onHand: new Prisma.Decimal('10.000'),
        },
      ]);
    });
    mockTx.stockMovement.create.mockImplementation(
      ({ data }: { data: Prisma.StockMovementUncheckedCreateInput }) => ({
        id: `mov-${data.warehouseId}-${data.variantId}`,
        ...data,
        quantityDelta: new Prisma.Decimal(data.quantityDelta.toString()),
        balanceBefore: new Prisma.Decimal(data.balanceBefore.toString()),
        balanceAfter: new Prisma.Decimal(data.balanceAfter.toString()),
        createdAt: new Date('2026-12-25T00:00:00.000Z'),
      }),
    );
    mockTx.stockBalance.update.mockImplementation(
      ({
        where,
        data,
      }: {
        where: {
          organizationId_warehouseId_variantId: {
            organizationId: string;
            warehouseId: string;
            variantId: string;
          };
        };
        data: { onHand: Prisma.Decimal };
      }) => ({
        id: 'bal',
        ...where.organizationId_warehouseId_variantId,
        onHand: data.onHand,
      }),
    );

    await service.applyMovements({
      organizationId: 'org-1',
      createdById: 'user-1',
      operationType: 'MULTI_IN',
      movements: [
        {
          warehouseId: 'wh-b',
          variantId: 'var-2',
          type: StockMovementType.IN,
          quantity: '1',
        },
        {
          warehouseId: 'wh-a',
          variantId: 'var-2',
          type: StockMovementType.IN,
          quantity: '1',
        },
        {
          warehouseId: 'wh-a',
          variantId: 'var-1',
          type: StockMovementType.IN,
          quantity: '1',
        },
      ],
    });

    expect(lockedOrder).toEqual(['wh-a:var-1', 'wh-a:var-2', 'wh-b:var-2']);
  });

  it('rejects duplicate OPENING movement for the same warehouse and variant', async () => {
    mockTx.membership.findUnique.mockResolvedValue({ id: 'mem-1' });
    mockTx.warehouse.findMany.mockResolvedValue([
      { id: 'wh-1', name: 'Main', status: WarehouseStatus.ACTIVE },
    ]);
    mockTx.productVariant.findMany.mockResolvedValue([
      {
        id: 'var-1',
        sku: 'SKU-1',
        status: ProductVariantStatus.ACTIVE,
        product: { status: ProductStatus.ACTIVE, deletedAt: null },
      },
    ]);
    mockTx.$executeRaw.mockResolvedValue(1);
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'bal-1',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        onHand: new Prisma.Decimal('10.000'),
      },
    ]);
    mockTx.stockMovement.findFirst.mockResolvedValue({ id: 'mov-existing' });

    await expect(
      service.applyMovements({
        organizationId: 'org-1',
        createdById: 'user-1',
        operationType: 'OPENING',
        movements: [
          {
            warehouseId: 'wh-1',
            variantId: 'var-1',
            type: StockMovementType.OPENING,
            quantity: '5.000',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockTx.stockMovement.create).not.toHaveBeenCalled();
  });
});
