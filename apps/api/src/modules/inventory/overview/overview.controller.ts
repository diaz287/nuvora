import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { OverviewService } from './overview.service';
import {
  EmptyOverviewQueryDto,
  RecentMovementsQueryDto,
  StockAlertsQueryDto,
} from './dto/overview-query.dto';

@Controller('inventory/overview')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class OverviewController {
  constructor(private readonly overviewService: OverviewService) {}

  @Get()
  async getOverview(
    @CurrentOrganization('id') organizationId: string,
    @Query() _query: EmptyOverviewQueryDto,
  ): Promise<ApiResponse> {
    void _query;
    const data = await this.overviewService.getOverview(organizationId);
    return {
      success: true,
      message: 'Inventory overview retrieved successfully',
      data,
    };
  }

  @Get('stock-alerts')
  async getStockAlerts(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: StockAlertsQueryDto,
  ): Promise<ApiResponse> {
    const data = await this.overviewService.getStockAlerts(
      organizationId,
      query,
    );
    return {
      success: true,
      message: 'Stock alerts retrieved successfully',
      data,
    };
  }

  @Get('recent-movements')
  async getRecentMovements(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: RecentMovementsQueryDto,
  ): Promise<ApiResponse> {
    const data = await this.overviewService.getRecentMovements(
      organizationId,
      query,
    );
    return {
      success: true,
      message: 'Recent stock movements retrieved successfully',
      data,
    };
  }

  @Get('warehouse-summary')
  async getWarehouseSummary(
    @CurrentOrganization('id') organizationId: string,
    @Query() _query: EmptyOverviewQueryDto,
  ): Promise<ApiResponse> {
    void _query;
    const data = await this.overviewService.getWarehouseSummary(organizationId);
    return {
      success: true,
      message: 'Warehouse summary retrieved successfully',
      data,
      meta: {
        thresholdNote:
          'ProductVariant.minStock is an organization-level threshold; use /inventory/overview/stock-alerts for LOW_STOCK / OUT_OF_STOCK status.',
      },
    };
  }
}
