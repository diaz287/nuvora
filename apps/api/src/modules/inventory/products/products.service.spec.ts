import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, ProductStatus, ProductVariantStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockTx = {
    category: {
      findFirst: jest.fn(),
    },
    product: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    productVariant: {
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    stockBalance: {
      findFirst: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    product: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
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

  it('creates simple product with normalized uppercase SKU and auto default variant', async () => {
    mockTx.productVariant.findFirst.mockResolvedValue(null);
    mockTx.product.create.mockResolvedValue({
      id: 'prod-1',
      name: 'Kopi Arabika',
      status: ProductStatus.ACTIVE,
      variants: [
        {
          id: 'var-1',
          sku: 'KOPI-ARB-001',
          isDefault: true,
        },
      ],
    });

    await service.create('org-1', {
      name: '  Kopi Arabika  ',
      baseUnit: 'pcs',
      variants: [
        {
          name: 'Default',
          sku: '  kopi-arb-001  ',
          sellingPrice: '25000.50',
          minStock: '5.5',
        },
      ],
    });

    expect(mockTx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          name: 'Kopi Arabika',
          baseUnit: 'pcs',
          variants: {
            create: [
              expect.objectContaining({
                sku: 'KOPI-ARB-001',
                isDefault: true,
                sellingPrice: new Prisma.Decimal('25000.50'),
                minStock: new Prisma.Decimal('5.5'),
              }),
            ],
          },
        }),
      }),
    );
  });

  it('rejects multiple variants when none is marked default', async () => {
    await expect(
      service.create('org-1', {
        name: 'Kaos Nuvora',
        baseUnit: 'pcs',
        variants: [
          { name: 'M', sku: 'KAOS-M', isDefault: false },
          { name: 'L', sku: 'KAOS-L', isDefault: false },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects product with two default variants', async () => {
    await expect(
      service.create('org-1', {
        name: 'Kaos Nuvora',
        baseUnit: 'pcs',
        variants: [
          { name: 'M', sku: 'KAOS-M', isDefault: true },
          { name: 'L', sku: 'KAOS-L', isDefault: true },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate SKU inside request payload', async () => {
    await expect(
      service.create('org-1', {
        name: 'Kaos Nuvora',
        baseUnit: 'pcs',
        variants: [
          { name: 'M', sku: 'kaos-m', isDefault: true },
          { name: 'L', sku: 'KAOS-M', isDefault: false },
        ],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects duplicate SKU already existing in organization', async () => {
    mockTx.productVariant.findFirst.mockResolvedValueOnce({ sku: 'KOPI-001' });

    await expect(
      service.create('org-1', {
        name: 'Kopi Robusta',
        baseUnit: 'pcs',
        variants: [{ name: 'Default', sku: 'kopi-001', isDefault: true }],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects foreign or archived category', async () => {
    mockTx.category.findFirst.mockResolvedValue(null);

    await expect(
      service.create('org-1', {
        name: 'Kopi',
        baseUnit: 'pcs',
        categoryId: 'cat-other-org',
        variants: [{ name: 'Default', sku: 'KOPI-1', isDefault: true }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('blocks archiving a variant that still has positive stock', async () => {
    mockTx.productVariant.findFirst.mockResolvedValue({
      id: 'var-1',
      isDefault: false,
    });
    mockTx.stockBalance.findFirst.mockResolvedValue({ id: 'bal-1' });

    await expect(
      service.archiveVariant('org-1', 'prod-1', 'var-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks archiving the only active variant of a product', async () => {
    mockTx.productVariant.findFirst.mockResolvedValue({
      id: 'var-1',
      isDefault: true,
    });
    mockTx.stockBalance.findFirst.mockResolvedValue(null);
    mockTx.productVariant.count.mockResolvedValue(1);

    await expect(
      service.archiveVariant('org-1', 'prod-1', 'var-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('archives product and all active variants when no positive stock exists', async () => {
    mockTx.product.findFirst.mockResolvedValue({ id: 'prod-1' });
    mockTx.stockBalance.findFirst.mockResolvedValue(null);
    mockTx.productVariant.updateMany.mockResolvedValue({ count: 2 });
    mockTx.product.update.mockResolvedValue({ id: 'prod-1' });

    const res = await service.archive('org-1', 'prod-1');

    expect(res).toEqual({ archived: true, id: 'prod-1' });
    expect(mockTx.productVariant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: ProductVariantStatus.ARCHIVED }),
      }),
    );
  });
});
