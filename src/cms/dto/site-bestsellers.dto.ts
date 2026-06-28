import { IsArray, IsString } from 'class-validator';

export class UpdateSiteBestsellersDto {
  @IsArray()
  @IsString({ each: true })
  skus!: string[];
}
