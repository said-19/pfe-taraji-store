import { IsString, MaxLength, MinLength } from 'class-validator';

export class SendCartAbandonmentMailDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  subject: string;

  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  message: string;
}
