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
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { ProductQueryDto } from './dto/product-query.dto';

@Controller('inventory/products')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @Body() dto: CreateProductDto,
  ): Promise<ApiResponse> {
    const product = await this.productsService.create(organizationId, dto);
    return {
      success: true,
      message: 'Product created successfully',
      data: { product },
    };
  }

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: ProductQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.productsService.findAll(organizationId, query);
    return {
      success: true,
      message: 'Products retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) productId: string,
  ): Promise<ApiResponse> {
    const product = await this.productsService.findOne(
      organizationId,
      productId,
    );
    return {
      success: true,
      message: 'Product retrieved successfully',
      data: { product },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) productId: string,
    @Body() dto: UpdateProductDto,
  ): Promise<ApiResponse> {
    const product = await this.productsService.update(
      organizationId,
      productId,
      dto,
    );
    return {
      success: true,
      message: 'Product updated successfully',
      data: { product },
    };
  }

  @Delete(':id')
  async archive(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) productId: string,
  ): Promise<ApiResponse> {
    const result = await this.productsService.archive(
      organizationId,
      productId,
    );
    return {
      success: true,
      message: 'Product archived successfully',
      data: result,
    };
  }

  @Post(':productId/variants')
  async addVariant(
    @CurrentOrganization('id') organizationId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: CreateProductVariantDto,
  ): Promise<ApiResponse> {
    const variant = await this.productsService.addVariant(
      organizationId,
      productId,
      dto,
    );
    return {
      success: true,
      message: 'Product variant created successfully',
      data: { variant },
    };
  }

  @Patch(':productId/variants/:variantId')
  async updateVariant(
    @CurrentOrganization('id') organizationId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() dto: UpdateProductVariantDto,
  ): Promise<ApiResponse> {
    const variant = await this.productsService.updateVariant(
      organizationId,
      productId,
      variantId,
      dto,
    );
    return {
      success: true,
      message: 'Product variant updated successfully',
      data: { variant },
    };
  }

  @Delete(':productId/variants/:variantId')
  async archiveVariant(
    @CurrentOrganization('id') organizationId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
  ): Promise<ApiResponse> {
    const result = await this.productsService.archiveVariant(
      organizationId,
      productId,
      variantId,
    );
    return {
      success: true,
      message: 'Product variant archived successfully',
      data: result,
    };
  }
}
