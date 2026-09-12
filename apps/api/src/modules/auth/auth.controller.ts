import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AccessTokenGuard } from './guards/access-token.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { ApiResponse } from '../../common/interfaces/api-response.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto): Promise<ApiResponse> {
    return this.authService.register(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Ip() ipAddress: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiResponse> {
    const userAgent = req.headers['user-agent'];
    const result = await this.authService.login(dto, { ipAddress, userAgent });

    res.cookie('refreshToken', result.rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return {
      success: result.success,
      message: result.message,
      data: result.data,
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiResponse> {
    const cookies = req.cookies as Record<string, string>;
    const rawRefreshToken = cookies?.refreshToken;
    const userAgent = req.headers['user-agent'];
    const result = await this.authService.refreshTokens(rawRefreshToken, {
      ipAddress,
      userAgent,
    });

    res.cookie('refreshToken', result.rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return {
      success: result.success,
      message: result.message,
      data: result.data,
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiResponse> {
    const cookies = req.cookies as Record<string, string>;
    const rawRefreshToken = cookies?.refreshToken;
    const result = await this.authService.logout(rawRefreshToken);

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
    });

    return result;
  }

  @UseGuards(AccessTokenGuard)
  @Get('me')
  async getMe(@CurrentUser('id') userId: string): Promise<ApiResponse> {
    const user = await this.authService.getMe(userId);
    return {
      success: true,
      data: { user },
    };
  }
}
