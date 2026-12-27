import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const DECIMAL_3DP_REGEX = /^\d+(\.\d{1,3})?$/;

export class StockAdjustmentDto {
  @IsUUID()
  warehouseId!: string;

  @IsUUID()
  variantId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(DECIMAL_3DP_REGEX, {
    message:
      'quantity must be a positive decimal string with up to 3 decimal places',
  })
  quantity!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  referenceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceId?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(3, { message: 'Adjustment reason must be at least 3 characters' })
  @MaxLength(1000)
  note!: string;
}
