import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    // Buat koneksi pool ke PostgreSQL menggunakan URL dari .env
    // const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const connectionString = process.env.DATABASE_URL;
    const pool = new Pool({ connectionString });

    // Bungkus pool tersebut menggunakan adapter Prisma
    const adapter = new PrismaPg(pool);

    // Masukkan adapter ke dalam pengaturan PrismaClient
    super({ adapter });
  }
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
