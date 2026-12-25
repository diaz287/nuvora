import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { TagsService } from './tags.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Controller('tags')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
  ): Promise<ApiResponse> {
    const items = await this.tagsService.findAll(organizationId);
    return {
      success: true,
      message: 'Tags retrieved successfully',
      data: { items },
    };
  }

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @Body() dto: CreateTagDto,
  ): Promise<ApiResponse> {
    const tag = await this.tagsService.create(organizationId, dto);
    return {
      success: true,
      message: 'Tag created successfully',
      data: { tag },
    };
  }

  @Patch(':id')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) tagId: string,
    @Body() dto: UpdateTagDto,
  ): Promise<ApiResponse> {
    const tag = await this.tagsService.update(organizationId, tagId, dto);
    return {
      success: true,
      message: 'Tag updated successfully',
      data: { tag },
    };
  }

  @Delete(':id')
  async remove(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) tagId: string,
  ): Promise<ApiResponse> {
    const result = await this.tagsService.remove(organizationId, tagId);
    return {
      success: true,
      message: 'Tag deleted successfully',
      data: result,
    };
  }
}
