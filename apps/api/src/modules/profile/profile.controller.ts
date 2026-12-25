import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ProfileService } from './profile.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { ApiResponse } from '../../common/interfaces/api-response.interface';

@Controller('profile')
@UseGuards(AccessTokenGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async getProfile(@CurrentUser('id') userId: string): Promise<ApiResponse> {
    const profile = await this.profileService.getProfile(userId);
    return {
      success: true,
      message: 'Profile retrieved successfully',
      data: profile,
    };
  }

  @Patch()
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() updateProfileDto: UpdateProfileDto,
  ): Promise<ApiResponse> {
    const profile = await this.profileService.updateProfile(
      userId,
      updateProfileDto,
    );
    return {
      success: true,
      message: 'Profile updated successfully',
      data: profile,
    };
  }

  @Patch('settings')
  async updateSettings(
    @CurrentUser('id') userId: string,
    @Body() updateSettingsDto: UpdateSettingsDto,
  ): Promise<ApiResponse> {
    const settings = await this.profileService.updateSettings(
      userId,
      updateSettingsDto,
    );
    return {
      success: true,
      message: 'Settings updated successfully',
      data: { settings },
    };
  }
}
