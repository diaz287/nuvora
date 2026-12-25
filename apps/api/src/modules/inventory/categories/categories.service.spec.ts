import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../database/prisma.service';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let service: CategoriesService;

  const mockPrisma = {
    $transaction: jest.fn(),
    category: {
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
        CategoriesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
    mockPrisma.$transaction.mockImplementation((ops: Promise<unknown>[]) =>
      Promise.all(ops),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rejects duplicate category name within the same organization', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });

    await expect(
      service.create('org-1', { name: 'Apparel' }),
    ).rejects.toThrow(ConflictException);
  });

  it('creates a trimmed category scoped to organization', async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);
    mockPrisma.category.create.mockResolvedValue({
      id: 'cat-1',
      organizationId: 'org-1',
      name: 'Apparel',
      description: 'Clothing items',
    });

    const result = await service.create('org-1', {
      name: '  Apparel  ',
      description: '  Clothing items  ',
    });

    expect(result.name).toBe('Apparel');
    expect(mockPrisma.category.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          organizationId: 'org-1',
          name: 'Apparel',
          description: 'Clothing items',
        },
      }),
    );
  });

  it('throws NotFoundException when category does not belong to organization', async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);

    await expect(service.findOne('org-1', 'cat-other-org')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('soft-archives category without hard delete', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });
    mockPrisma.category.update.mockResolvedValue({ id: 'cat-1' });

    const result = await service.archive('org-1', 'cat-1');

    expect(result).toEqual({ archived: true, id: 'cat-1' });
    expect(mockPrisma.category.update).toHaveBeenCalledWith({
      where: { id_organizationId: { id: 'cat-1', organizationId: 'org-1' } },
      data: { deletedAt: expect.any(Date) },
    });
  });
});
