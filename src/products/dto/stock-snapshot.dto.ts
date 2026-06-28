import { IsArray, IsString } from 'class-validator';

export class StockSnapshotDto {
  @IsArray()
  @IsString({ each: true })
  skus!: string[];
}
