import { Controller, Get, InternalServerErrorException } from '@nestjs/common';
import { AppService } from './app.service';
import { PrismaService } from './database/prisma.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('health')
  async checkHealth() {
    let dbStatus = 'disconnected';

    try {
      // Melakukan "ping" ringan ke database PostgreSQL
      await this.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch (error) {
      console.error('Alasan Gagal:', error);
      dbStatus = 'error';
      throw new InternalServerErrorException({
        status: 'error',
        database: dbStatus,
        message: 'Gagal terhubung ke database',
        timestamp: new Date().toISOString(),
      });
    }

    // Response ideal sesuai dengan target Anda
    return {
      status: 'ok',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    };
  }
}
