import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { StockOperationsService } from './stock-operations.service';
import { StockBalanceService } from './stock-balance.service';
import { StockOperationDto } from './dto/stock-operation.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';
import { StockQueryDto } from './dto/stock-query.dto';

@Controller('inventory/stock')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class StockController {
  constructor(
    private readonly stockOperations: StockOperationsService,
    private readonly stockBalances: StockBalanceService,
  ) {}

  @Post('opening')
  async recordOpening(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: StockOperationDto,
  ): Promise<ApiResponse> {
    const result = await this.stockOperations.recordOpening(
      organizationId,
      userId,
      idempotencyKey,
      dto,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Opening stock retrieved from previous request'
        : 'Opening stock recorded successfully',
      data: {
        movement: result.movement,
        balance: result.balance,
      },
      meta: { replayed: result.replayed },
    };
  }

  @Post('in')
  async recordStockIn(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: StockOperationDto,
  ): Promise<ApiResponse> {
    const result = await this.stockOperations.recordStockIn(
      organizationId,
      userId,
      idempotencyKey,
      dto,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Stock in retrieved from previous request'
        : 'Stock in recorded successfully',
      data: {
        movement: result.movement,
        balance: result.balance,
      },
      meta: { replayed: result.replayed },
    };
  }

  @Post('out')
  async recordStockOut(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: StockOperationDto,
  ): Promise<ApiResponse> {
    const result = await this.stockOperations.recordStockOut(
      organizationId,
      userId,
      idempotencyKey,
      dto,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Stock out retrieved from previous request'
        : 'Stock out recorded successfully',
      data: {
        movement: result.movement,
        balance: result.balance,
      },
      meta: { replayed: result.replayed },
    };
  }

  @Post('adjustments/in')
  async recordAdjustmentIn(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: StockAdjustmentDto,
  ): Promise<ApiResponse> {
    const result = await this.stockOperations.recordAdjustmentIn(
      organizationId,
      userId,
      idempotencyKey,
      dto,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Stock adjustment retrieved from previous request'
        : 'Stock adjustment (in) recorded successfully',
      data: {
        movement: result.movement,
        balance: result.balance,
      },
      meta: { replayed: result.replayed },
    };
  }

  @Post('adjustments/out')
  async recordAdjustmentOut(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: StockAdjustmentDto,
  ): Promise<ApiResponse> {
    const result = await this.stockOperations.recordAdjustmentOut(
      organizationId,
      userId,
      idempotencyKey,
      dto,
    );
    return {
      success: true,
      message: result.replayed
        ? 'Stock adjustment retrieved from previous request'
        : 'Stock adjustment (out) recorded successfully',
      data: {
        movement: result.movement,
        balance: result.balance,
      },
      meta: { replayed: result.replayed },
    };
  }

  @Get('balances')
  async listBalances(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: StockQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.stockBalances.listBalances(organizationId, query);
    return {
      success: true,
      message: 'Stock balances retrieved successfully',
      data: result,
    };
  }

  @Get('balances/:variantId')
  async getVariantBalances(
    @CurrentOrganization('id') organizationId: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
  ): Promise<ApiResponse> {
    const result = await this.stockBalances.getVariantBalances(
      organizationId,
      variantId,
    );
    return {
      success: true,
      message: 'Variant stock balances retrieved successfully',
      data: result,
    };
  }
}
