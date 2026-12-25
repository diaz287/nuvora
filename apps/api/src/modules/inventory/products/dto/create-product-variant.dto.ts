import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ProductVariantStatus } from '@prisma/client';

const NON_NEGATIVE_PRICE_REGEX = /^\d+(\.\d{1,2})?$/;
const NON_NEGATIVE_STOCK_REGEX = /^\d+(\.\d{1,3})?$/;

export class CreateProductVariantDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(100)
  sku!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  barcode?: string | null;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown> | null;

  @IsOptional()
  @IsString()
  @Matches(NON_NEGATIVE_PRICE_REGEX, {
    message:
      'sellingPrice must be a non-negative decimal string with up to 2 decimal places',
  })
  sellingPrice?: string;

  @IsOptional()
  @IsString()
  @Matches(NON_NEGATIVE_STOCK_REGEX, {
    message:
      'minStock must be a non-negative decimal string with up to 3 decimal places',
  })
  minStock?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsEnum(ProductVariantStatus)
  status?: ProductVariantStatus;
}
