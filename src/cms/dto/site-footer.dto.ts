import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class FooterLinkDto {
  @IsString()
  @IsNotEmpty()
  label!: string;

  @IsString()
  @IsNotEmpty()
  href!: string;
}

export class BoutiqueDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  hours?: string;

  @IsOptional()
  @IsString()
  mapEmbedUrl?: string;

  @IsOptional()
  @IsString()
  directionsUrl?: string;
}

export class UpdateSiteFooterDto {
  /** Chaîne vide acceptée : valeurs par défaut appliquées dans CmsService.updateFooter */
  @IsString()
  brandLine!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  shopLinks!: FooterLinkDto[];

  @IsString()
  socialHeading!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  socialLinks!: FooterLinkDto[];

  @IsString()
  infoHeading!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  infoLinks!: FooterLinkDto[];

  @IsString()
  contactHeading!: string;

  @IsString()
  phone!: string;

  @IsString()
  email!: string;

  @IsString()
  accountHeading!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  accountLinks!: FooterLinkDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BoutiqueDto)
  boutiques!: BoutiqueDto[];

  @IsString()
  newsletterTitle!: string;

  @IsString()
  newsletterConsentText!: string;

  @IsString()
  legalCgvHtml!: string;

  @IsString()
  legalPrivacyHtml!: string;

  @IsString()
  legalLivraisonHtml!: string;
}
