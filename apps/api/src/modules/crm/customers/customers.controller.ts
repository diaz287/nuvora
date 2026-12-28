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
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { UpdateCustomerStatusDto } from './dto/update-customer-status.dto';
import { CustomerQueryDto } from './dto/customer-query.dto';

@Controller('customers')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) { }

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCustomerDto,
  ): Promise<ApiResponse> {
    const result = await this.customersService.create(
      organizationId,
      userId,
      dto,
    );

    return {
      success: true,
      message: 'Customer created successfully',
      data: { customer: result.customer },
      meta: {
        duplicateWarning: result.duplicateWarning,
        possibleDuplicates: result.possibleDuplicates,
      },
    };
  }

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: CustomerQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.customersService.findAll(organizationId, query);

    return {
      success: true,
      message: 'Customers retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
  ): Promise<ApiResponse> {
    const customer = await this.customersService.findOne(
      organizationId,
      customerId,
    );

    return {
      success: true,
      message: 'Customer retrieved successfully',
      data: { customer },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body() dto: UpdateCustomerDto,
  ): Promise<ApiResponse> {
    const result = await this.customersService.update(
      organizationId,
      userId,
      customerId,
      dto,
    );

    return {
      success: true,
      message: 'Customer updated successfully',
      data: { customer: result.customer },
      meta: {
        duplicateWarning: result.duplicateWarning,
        possibleDuplicates: result.possibleDuplicates,
      },
    };
  }

  @Patch(':id/status')
  async updateStatus(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body() dto: UpdateCustomerStatusDto,
  ): Promise<ApiResponse> {
    const customer = await this.customersService.updateStatus(
      organizationId,
      userId,
      customerId,
      dto.status,
    );

    return {
      success: true,
      message: 'Customer status updated successfully',
      data: { customer },
    };
  }

  @Delete(':id')
  async archive(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
  ): Promise<ApiResponse> {
    const result = await this.customersService.archive(
      organizationId,
      userId,
      customerId,
    );

    return {
      success: true,
      message: 'Customer archived successfully',
      data: result,
    };
  }
}
