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
import { MovementsService } from './movements.service';
import { MovementQueryDto } from './dto/movement-query.dto';

@Controller('inventory/movements')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class MovementsController {
  constructor(private readonly movementsService: MovementsService) {}

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: MovementQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.movementsService.findAll(organizationId, query);
    return {
      success: true,
      message: 'Stock movements retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) movementId: string,
  ): Promise<ApiResponse> {
    const movement = await this.movementsService.findOne(
      organizationId,
      movementId,
    );
    return {
      success: true,
      message: 'Stock movement retrieved successfully',
      data: { movement },
    };
  }
}
