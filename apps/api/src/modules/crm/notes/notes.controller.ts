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
import type { OrganizationRole } from '@prisma/client';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { OrganizationContextGuard } from '../../organizations/guards/organization-context.guard';
import { CurrentOrganization } from '../../organizations/decorators/current-organization.decorator';
import type { ApiResponse } from '../../../common/interfaces/api-response.interface';
import { NotesService } from './notes.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

@Controller('customers/:id/notes')
@UseGuards(AccessTokenGuard, OrganizationContextGuard)
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  async findAll(
    @CurrentOrganization('id') organizationId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
  ): Promise<ApiResponse> {
    const items = await this.notesService.findAll(organizationId, customerId);
    return {
      success: true,
      message: 'Notes retrieved successfully',
      data: { items },
    };
  }

  @Post()
  async create(
    @CurrentOrganization('id') organizationId: string,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body() dto: CreateNoteDto,
  ): Promise<ApiResponse> {
    const note = await this.notesService.create(
      organizationId,
      customerId,
      userId,
      dto,
    );
    return {
      success: true,
      message: 'Note added successfully',
      data: { note },
    };
  }

  @Patch(':noteId')
  async update(
    @CurrentOrganization('id') organizationId: string,
    @CurrentOrganization('role') role: OrganizationRole,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
    @Body() dto: UpdateNoteDto,
  ): Promise<ApiResponse> {
    const note = await this.notesService.update(
      organizationId,
      customerId,
      noteId,
      userId,
      role,
      dto,
    );
    return {
      success: true,
      message: 'Note updated successfully',
      data: { note },
    };
  }

  @Delete(':noteId')
  async archive(
    @CurrentOrganization('id') organizationId: string,
    @CurrentOrganization('role') role: OrganizationRole,
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
  ): Promise<ApiResponse> {
    const result = await this.notesService.archive(
      organizationId,
      customerId,
      noteId,
      userId,
      role,
    );
    return {
      success: true,
      message: 'Note deleted successfully',
      data: result,
    };
  }
}
