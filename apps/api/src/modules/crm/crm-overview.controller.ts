import { Controller, Get, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../common/interfaces/api-response.interface';
import { CustomersService } from './customers/customers.service';

@Controller('crm')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class CrmOverviewController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('overview')
  async getOverview(
    @CurrentOrganization('id') organizationId: string,
  ): Promise<ApiResponse> {
    const overview = await this.customersService.getOverview(organizationId);

    return {
      success: true,
      message: 'CRM overview retrieved successfully',
      data: overview,
    };
  }
}
