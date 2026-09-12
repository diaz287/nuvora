import { Controller, Get, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../organizations/decorators/current-organization.decorator';
import { DashboardService } from './dashboard.service';
import type { OrganizationContext } from '../auth/interfaces/auth.types';

@Controller('dashboard')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  async getDashboard(@CurrentOrganization() organization: OrganizationContext) {
    const data = await this.dashboardService.getDashboard(organization.id);

    return {
      success: true,
      message: 'Dashboard retrieved successfully',
      data,
    };
  }
}
