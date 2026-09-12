import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '../../database/prisma.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let prisma: PrismaService;

  const mockPrismaService = {
    activity: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getDashboard', () => {
    const mockOrgId = 'org_123';

    it('should return dashboard data scoped to the organization', async () => {
      mockPrismaService.activity.findMany.mockResolvedValue([]);

      const result = await service.getDashboard(mockOrgId);

      expect(result.overview.revenue.value).toBe(0); // Sesuai sprint 1
      expect(result.activities).toEqual([]);
      expect(mockPrismaService.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: mockOrgId },
        }),
      );
    });

    it('should fetch maximum 10 activities ordered by descending date', async () => {
      mockPrismaService.activity.findMany.mockResolvedValue([]);

      await service.getDashboard(mockOrgId);

      expect(mockPrismaService.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          orderBy: { createdAt: 'desc' },
        }),
      );
    });
  });
});
