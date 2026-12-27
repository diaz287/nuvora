import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

const DECIMAL_3DP_REGEX = /^\d+(\.\d{1,3})?$/;

export class TransferItemDto {
  @IsUUID()
  variantId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(DECIMAL_3DP_REGEX, {
    message:
      'quantity must be a positive decimal string with up to 3 decimal places',
  })
  quantity!: string;
}
