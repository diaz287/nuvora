import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CustomerActivityType, CustomerStatus, CustomerType } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CustomersService } from './customers.service';

describe('CustomersService', () => {
  let service: CustomersService;

  const mockTx = {
    membership: {
      findUnique: jest.fn(),
    },
    tag: {
      findMany: jest.fn(),
    },
    customer: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    customerTag: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    customerActivity: {
      create: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    customer: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
    mockPrisma.$transaction.mockImplementation(
      (arg: ((tx: typeof mockTx) => Promise<unknown>) | Promise<unknown>[]) => {
        if (typeof arg === 'function') {
          return arg(mockTx);
        }
        return Promise.all(arg);
      },
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('creates customer, logs CREATED activity, and returns duplicate warning when email/phone match', async () => {
    mockTx.customer.findMany.mockResolvedValue([
      {
        id: 'existing-1',
        name: 'Andi Lama',
        email: 'andi@example.com',
        phone: '+628123456789',
      },
    ]);
    mockTx.customer.create.mockResolvedValue({
      id: 'cust-1',
      name: 'Andi Baru',
      organizationId: 'org-1',
      customerType: CustomerType.INDIVIDUAL,
      status: CustomerStatus.LEAD,
    });
    mockTx.customerActivity.create.mockResolvedValue({});

    const result = await service.create('org-1', 'user-1', {
      name: 'Andi Baru',
      email: 'ANDI@example.com',
      phone: '+628123456789',
    });

    expect(result.duplicateWarning).toBe(true);
    expect(result.possibleDuplicates).toEqual([
      {
        id: 'existing-1',
        name: 'Andi Lama',
        matchedFields: ['email', 'phone'],
      },
    ]);
    expect(mockTx.customerActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        customerId: 'cust-1',
        userId: 'user-1',
        type: CustomerActivityType.CREATED,
      }),
    });
  });

  it('blocks assigning a customer to a user outside the organization', async () => {
    mockTx.membership.findUnique.mockResolvedValue(null);

    await expect(
      service.create('org-1', 'user-1', {
        name: 'Foreign Assignee Test',
        assignedToId: 'foreign-user-id',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks attaching tags from another organization', async () => {
    mockTx.tag.findMany.mockResolvedValue([]);

    await expect(
      service.create('org-1', 'user-1', {
        name: 'Foreign Tag Test',
        tagIds: ['foreign-tag-id'],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException when finding a customer not scoped to organization', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue(null);

    await expect(service.findOne('org-1', 'cust-in-org-2')).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'cust-in-org-2',
          organizationId: 'org-1',
          deletedAt: null,
        },
      }),
    );
  });

  it('aggregates CRM overview counts accurately', async () => {
    mockPrisma.customer.groupBy.mockResolvedValue([
      { status: CustomerStatus.LEAD, _count: { _all: 3 } },
      { status: CustomerStatus.PROSPECT, _count: { _all: 2 } },
      { status: CustomerStatus.CUSTOMER, _count: { _all: 5 } },
    ]);

    const overview = await service.getOverview('org-1');

    expect(overview).toEqual({
      totalCustomers: 10,
      newLeads: 3,
      prospects: 2,
      activeCustomers: 5,
      inactiveCustomers: 0,
    });
  });
});
