import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

const DECIMAL_3DP_REGEX = /^\d+(\.\d{1,3})?$/;

export class StockOperationDto {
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

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
