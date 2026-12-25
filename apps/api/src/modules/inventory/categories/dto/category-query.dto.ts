import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export type CategorySortField = 'name' | 'createdAt' | 'updatedAt';

export class CategoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeArchived: boolean = false;

  @IsOptional()
  @IsIn(['name', 'createdAt', 'updatedAt'])
  sort: CategorySortField = 'name';

  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order: string = 'asc';
}
