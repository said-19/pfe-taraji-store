import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class PromoCodeRowDto {
  @IsString()
  code!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  discountTnd?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPercent?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetSkus?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetMainCategories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetSubCategories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetCollections?: string[];
}

export class CheckoutSettingsDto {
  @IsOptional()
  @IsBoolean()
  cartGoalEnabled?: boolean;

  @IsOptional()
  @IsIn(['free_shipping', 'discount'])
  cartGoalType?: 'free_shipping' | 'discount';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  cartGoalTargetTnd?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  cartGoalRewardValue?: number;

  @IsOptional()
  @IsString()
  cartGoalRewardLabel?: string;

  @IsOptional()
  @IsString()
  cartTitle?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PromoCodeRowDto)
  promoCodes?: PromoCodeRowDto[];
}
