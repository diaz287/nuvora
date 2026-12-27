import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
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
import { TransfersService } from './transfers.service';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { UpdateTransferDto } from './dto/update-transfer.dto';
import { TransferItemDto } from './dto/transfer-item.dto';
import { UpdateTransferItemDto } from './dto/update-transfer-item.dto';
import { TransferQueryDto } from './dto/transfer-query.dto';

@Controller('inventory/transfers')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateTransferDto,
  ): Promise<ApiResponse> {
    const transfer = await this.transfersService.create(
      organizationId,
      userId,
      dto,
    );
    return {
      success: true,
      message: 'Stock transfer draft created successfully',
      data: { transfer },
    };
  }

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: TransferQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.transfersService.findAll(organizationId, query);
    return {
      success: true,
      message: 'Stock transfers retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
  ): Promise<ApiResponse> {
    const transfer = await this.transfersService.findOne(
      organizationId,
      transferId,
    );
    return {
      success: true,
      message: 'Stock transfer retrieved successfully',
      data: { transfer },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body() dto: UpdateTransferDto,
  ): Promise<ApiResponse> {
    const transfer = await this.transfersService.update(
      organizationId,
      transferId,
      dto,
    );
    return {
      success: true,
      message: 'Stock transfer draft updated successfully',
      data: { transfer },
    };
  }

  @Post(':id/items')
  async addItem(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body() dto: TransferItemDto,
  ): Promise<ApiResponse> {
    const item = await this.transfersService.addItem(
      organizationId,
      transferId,
      dto,
    );
    return {
      success: true,
      message: 'Transfer item added successfully',
      data: { item },
    };
  }

  @Patch(':id/items/:itemId')
  async updateItem(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateTransferItemDto,
  ): Promise<ApiResponse> {
    const item = await this.transfersService.updateItem(
      organizationId,
      transferId,
      itemId,
      dto,
    );
    return {
      success: true,
      message: 'Transfer item updated successfully',
      data: { item },
    };
  }

  @Delete(':id/items/:itemId')
  async removeItem(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<ApiResponse> {
    const result = await this.transfersService.removeItem(
      organizationId,
      transferId,
      itemId,
    );
    return {
      success: true,
      message: 'Transfer item removed successfully',
      data: result,
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/complete')
  async complete(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<ApiResponse> {
    const result = await this.transfersService.complete(
      organizationId,
      userId,
      transferId,
      idempotencyKey,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Stock transfer completion retrieved from previous request'
        : 'Stock transfer completed successfully',
      data: {
        transfer: result.transfer,
        movements: result.movements,
        balances: result.balances,
      },
      meta: { replayed: result.replayed },
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/cancel')
  async cancel(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) transferId: string,
  ): Promise<ApiResponse> {
    const transfer = await this.transfersService.cancel(
      organizationId,
      transferId,
    );
    return {
      success: true,
      message: 'Stock transfer cancelled successfully',
      data: { transfer },
    };
  }
}
