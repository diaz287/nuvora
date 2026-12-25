import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehouseQueryDto } from './dto/warehouse-query.dto';

@Controller('inventory/warehouses')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @Body() dto: CreateWarehouseDto,
  ): Promise<ApiResponse> {
    const warehouse = await this.warehousesService.create(organizationId, dto);
    return {
      success: true,
      message: 'Warehouse created successfully',
      data: { warehouse },
    };
  }

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: WarehouseQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.warehousesService.findAll(organizationId, query);
    return {
      success: true,
      message: 'Warehouses retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) warehouseId: string,
  ): Promise<ApiResponse> {
    const warehouse = await this.warehousesService.findOne(
      organizationId,
      warehouseId,
    );
    return {
      success: true,
      message: 'Warehouse retrieved successfully',
      data: { warehouse },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) warehouseId: string,
    @Body() dto: UpdateWarehouseDto,
  ): Promise<ApiResponse> {
    const warehouse = await this.warehousesService.update(
      organizationId,
      warehouseId,
      dto,
    );
    return {
      success: true,
      message: 'Warehouse updated successfully',
      data: { warehouse },
    };
  }

  @Delete(':id')
  async deactivate(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) warehouseId: string,
  ): Promise<ApiResponse> {
    const result = await this.warehousesService.deactivate(
      organizationId,
      warehouseId,
    );
    return {
      success: true,
      message: 'Warehouse deactivated successfully',
      data: result,
    };
  }
}
