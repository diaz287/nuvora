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
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryQueryDto } from './dto/category-query.dto';

@Controller('inventory/categories')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @Body() dto: CreateCategoryDto,
  ): Promise<ApiResponse> {
    const category = await this.categoriesService.create(organizationId, dto);
    return {
      success: true,
      message: 'Category created successfully',
      data: { category },
    };
  }

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Query() query: CategoryQueryDto,
  ): Promise<ApiResponse> {
    const result = await this.categoriesService.findAll(organizationId, query);
    return {
      success: true,
      message: 'Categories retrieved successfully',
      data: result,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
  ): Promise<ApiResponse> {
    const category = await this.categoriesService.findOne(
      organizationId,
      categoryId,
    );
    return {
      success: true,
      message: 'Category retrieved successfully',
      data: { category },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<ApiResponse> {
    const category = await this.categoriesService.update(
      organizationId,
      categoryId,
      dto,
    );
    return {
      success: true,
      message: 'Category updated successfully',
      data: { category },
    };
  }

  @Delete(':id')
  async archive(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) categoryId: string,
  ): Promise<ApiResponse> {
    const result = await this.categoriesService.archive(
      organizationId,
      categoryId,
    );
    return {
      success: true,
      message: 'Category archived successfully',
      data: result,
    };
  }
}
