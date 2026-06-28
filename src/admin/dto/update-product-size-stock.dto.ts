import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class ProductSizeStockRowDto {
  @IsString()
  size!: string;

  @IsNumber()
  @Min(0)
  stock!: number;
}

export class UpdateProductSizeStockDto {
  @IsString()
  sku!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductSizeStockRowDto)
  sizeStock!: ProductSizeStockRowDto[];
}
