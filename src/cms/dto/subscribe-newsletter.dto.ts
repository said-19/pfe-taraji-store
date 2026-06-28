import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsNotEmpty } from 'class-validator';

export class SubscribeNewsletterDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  /** Accepte true JSON ou chaînes "true" / "1" (certains clients). */
  @Transform(
    ({ value }) =>
      value === true || value === 'true' || value === 1 || value === '1',
  )
  @IsBoolean()
  consent!: boolean;
}
