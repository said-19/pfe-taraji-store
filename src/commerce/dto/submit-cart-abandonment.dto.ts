import {
  ArrayMaxSize,
  IsEmail,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const steps = ['checkout', 'cart'] as const;

export class SubmitCartAbandonmentDto {
  @IsOptional()
  @IsEmail()
  @MaxLength(180)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  reasons: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  otherText?: string;

  @IsOptional()
  @IsString()
  @IsIn([...steps])
  step?: (typeof steps)[number];

  @IsOptional()
  @IsNumber()
  subtotalTnd?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  itemTitles?: string[];
}
