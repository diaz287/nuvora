import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { ReconciliationService } from './reconciliation.service';
import { ReconciliationQueryDto } from './dto/reconciliation-query.dto';

@Controller('inventory/reconciliation')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class ReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Get()
  async reconcile(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: ReconciliationQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.reconciliationService.reconcile(
      organizationId,
      query,
    );
    return {
      success: true,
      message: 'Stock reconciliation completed successfully',
      data: result,
    };
  }

  @Get(':variantId')
  async reconcileVariant(
    @CurrentOrganization('id') organizationId: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Query() query: ReconciliationQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.reconciliationService.reconcileVariant(
      organizationId,
      variantId,
      query,
    );
    return {
      success: true,
      message: 'Variant stock reconciliation completed successfully',
      data: result,
    };
  }
}
