import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { SwitchOrganizationDto } from './dto/switch-organization.dto';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { OrganizationContextGuard } from './guards/organization-context.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { OrganizationRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentOrganization } from './decorators/current-organization.decorator';
import type { ApiResponse } from '../../common/interfaces/api-response.interface';

@Controller('organizations')
@UseGuards(AccessTokenGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  async create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateOrganizationDto,
  ): Promise<ApiResponse> {
    return this.organizationsService.create(userId, dto);
  }

  @Get()
  async findMyOrganizations(
    @CurrentUser('id') userId: string,
    @CurrentUser('activeOrganizationId') activeOrgId: string | null,
  ): Promise<ApiResponse> {
    return this.organizationsService.findMyOrganizations(userId, activeOrgId);
  }

  @UseGuards(OrganizationContextGuard)
  @Get('current')
  async getCurrent(
    @CurrentUser('id') userId: string,
    @CurrentUser('activeOrganizationId') activeOrgId: string | null,
  ): Promise<ApiResponse> {
    return this.organizationsService.getCurrent(userId, activeOrgId);
  }

  @UseGuards(OrganizationContextGuard, RolesGuard)
  @Roles(OrganizationRole.OWNER, OrganizationRole.ADMIN)
  @Patch('current')
  async updateCurrent(
    @CurrentUser('id') userId: string,
    @CurrentOrganization('id') activeOrgId: string,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<ApiResponse> {
    return this.organizationsService.updateCurrent(userId, activeOrgId, dto);
  }

  @Post('switch')
  async switchOrganization(
    @CurrentUser('id') userId: string,
    @Body() dto: SwitchOrganizationDto,
  ): Promise<ApiResponse> {
    return this.organizationsService.switchOrganization(userId, dto);
  }
}
