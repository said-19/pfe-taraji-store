import { IsString, MinLength } from 'class-validator';

export class AddWishlistDto {
  @IsString()
  @MinLength(1, { message: 'SKU requis.' })
  sku: string;
}
