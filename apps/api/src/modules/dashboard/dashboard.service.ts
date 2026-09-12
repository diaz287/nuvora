import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { DashboardResponse } from './interfaces/dashboard.types';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(organizationId: string): Promise<DashboardResponse> {
    // Kueri aktivitas yang secara ketat dibatasi oleh organizationId
    const activities = await this.prisma.activity.findMany({
      where: {
        organizationId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
    });

    return {
      overview: {
        revenue: { value: 0, currency: 'IDR', growth: 0 },
        customers: { value: 0, growth: 0 },
        invoices: { value: 0, growth: 0 },
        outstanding: { value: 0, currency: 'IDR' },
      },
      revenueChart: [],
      activities,
      aiInsight: {
        status: 'unavailable',
        message: 'AI insights will appear once your business has enough data.',
      },
    };
  }
}
