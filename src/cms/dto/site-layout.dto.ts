import { Transform, Type } from 'class-transformer';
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
import { PromoCodeRowDto } from './checkout-settings.dto';

/** Accepte bool / stockage Mongo partiel (champ absent → visible par défaut). */
function layoutVisible(value: unknown, defaultVisible = true): boolean {
  if (value === true || value === 'true' || value === 1 || value === '1')
    return true;
  if (value === false || value === 'false' || value === 0 || value === '0')
    return false;
  return defaultVisible;
}

function trimOrUndef(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const t = value.trim();
  return t.length ? t : undefined;
}

export class SiteLayoutNavSubDto {
  @IsString()
  id!: string;

  @IsString()
  label!: string;

  @Transform(({ value }) => layoutVisible(value, true))
  @IsBoolean()
  visible!: boolean;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  subKey?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  customHref?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  collectionSlug?: string;
}

export class SiteLayoutNavCategoryDto {
  @IsString()
  id!: string;

  @IsString()
  label!: string;

  @Transform(({ value }) => layoutVisible(value, true))
  @IsBoolean()
  visible!: boolean;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  mainKey?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  customHref?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  collectionSlug?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteLayoutNavSubDto)
  subcategories!: SiteLayoutNavSubDto[];
}

/** Cibles CTA bannières accueil — doit rester aligné avec `HERO_LINK_TARGETS` (cms.service) et le front. */
export const HOME_HERO_LINK_TARGETS = [
  'nouveautes',
  'bestsellers',
  'catalogue',
  'collection',
  'promo',
  'featured',
  'catalog_main',
  'catalog_sub',
  'flocage',
] as const;

const HOME_COLLECTIONS_PLACEMENTS = [
  'after_gallery',
  'after_hero',
  'after_sections',
  'before_testimonials',
] as const;

export class HomeHeroSlideDto {
  @IsString()
  id!: string;

  @IsString()
  imageUrl!: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  kicker?: string;

  @IsString()
  title!: string;

  @IsString()
  buttonLabel!: string;

  /** Copie mutable pour class-validator (évite soucis avec tuples `readonly`). */
  @IsIn([...HOME_HERO_LINK_TARGETS])
  linkTarget!: (typeof HOME_HERO_LINK_TARGETS)[number];

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  collectionSlug?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  catalogMainKey?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  catalogSubKey?: string;

  @Transform(({ value }) => layoutVisible(value, true))
  @IsOptional()
  @IsBoolean()
  visible?: boolean;
}

export class AuthVitrineImagesDto {
  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  login?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  register?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  forgotPassword?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  resetPassword?: string;
}

export class UpdateSiteLayoutDto {
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((s) =>
            (typeof s === 'string' ? s.trim() : String(s ?? '')).trim(),
          )
          .filter(Boolean)
      : [],
  )
  @IsArray()
  @IsString({ each: true })
  homeGalleryImages!: string[];

  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((s) =>
            (typeof s === 'string' ? s.trim() : String(s ?? '')).trim(),
          )
          .filter(Boolean)
      : [],
  )
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  homeAmbianceGalleryImages?: string[];

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsIn([...HOME_COLLECTIONS_PLACEMENTS])
  homeCollectionsPlacement?: (typeof HOME_COLLECTIONS_PLACEMENTS)[number];

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : ''))
  @IsString()
  headerMessage!: string;

  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((s) =>
            (typeof s === 'string' ? s.trim() : String(s ?? '')).trim(),
          )
          .filter(Boolean)
      : [],
  )
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  headerMessages?: string[];

  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((s) =>
            (typeof s === 'string' ? s.trim() : String(s ?? '')).trim(),
          )
          .filter(Boolean)
      : [],
  )
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  homeFeaturedSkus?: string[];

  @Transform(({ value }) => layoutVisible(value, true))
  @IsOptional()
  @IsBoolean()
  cartGoalEnabled?: boolean;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsIn(['free_shipping', 'discount'])
  cartGoalType?: 'free_shipping' | 'discount';

  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100000)
  cartGoalTargetTnd?: number;

  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100000)
  cartGoalRewardValue?: number;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  cartGoalRewardLabel?: string;

  @Transform(({ value }) => trimOrUndef(value))
  @IsOptional()
  @IsString()
  cartTitle?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PromoCodeRowDto)
  promoCodes?: PromoCodeRowDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HomeHeroSlideDto)
  homeHeroSlides?: HomeHeroSlideDto[];

  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .map((s) => (typeof s === 'string' ? s.trim() : String(s ?? '')).trim())
          .filter(Boolean)
      : undefined,
  )
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  homeBlockOrder?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteLayoutNavCategoryDto)
  navCategories!: SiteLayoutNavCategoryDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => AuthVitrineImagesDto)
  authVitrineImages?: AuthVitrineImagesDto;
}
