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
import { ActivitiesService } from './activities.service';
import { ActivityQueryDto } from './dto/activity-query.dto';

@Controller('customers/:id/activities')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Query() query: ActivityQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.activitiesService.findByCustomer(
      organizationId,
      customerId,
      query,
    );

    return {
      success: true,
      message: 'Activities retrieved successfully',
      data: result,
    };
  }
}
