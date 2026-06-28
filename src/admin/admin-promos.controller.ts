import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CollectionsService } from '../products/collections.service';
import { CatalogCategoriesService } from '../products/catalog-categories.service';
import { ProductsService } from '../products/products.service';
import {
  Promo,
  PromoDocument,
  type PromoScope,
} from '../products/schemas/promo.schema';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/promos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminPromosController {
  constructor(
    @InjectModel(Promo.name) private readonly promoModel: Model<PromoDocument>,
    private readonly products: ProductsService,
    private readonly collections: CollectionsService,
    private readonly catalogCategories: CatalogCategoriesService,
  ) {}

  @Get()
  list() {
    return this.promoModel.find().sort({ updatedAt: -1 }).lean().exec();
  }

  /** Libellés pour formulaire : catégories, sous-catégories et collections. */
  @Get('form-options')
  async formOptions() {
    const [mainCategories, subCategories, collections] = await Promise.all([
      this.catalogCategories.listMainCategoriesForAdmin(),
      this.products.listDistinctSubCategoriesForAdmin(),
      this.collections.listSlugsForAdmin(),
    ]);
    return { mainCategories, subCategories, collections };
  }

  @Post()
  async create(
    @Body()
    body: {
      scope?: PromoScope;
      sku?: string;
      subCategoryKey?: string;
      collectionSlug?: string;
      active?: boolean;
      label?: string;
      percentOff?: number;
      fixedOff?: number;
    },
  ) {
    const pct =
      body.percentOff != null && !Number.isNaN(Number(body.percentOff))
        ? Number(body.percentOff)
        : undefined;
    const fix =
      body.fixedOff != null && !Number.isNaN(Number(body.fixedOff))
        ? Number(body.fixedOff)
        : undefined;
    if ((pct == null || pct <= 0) && (fix == null || fix <= 0)) {
      throw new BadRequestException(
        'Indiquez une réduction en pourcentage ou un montant TND positif.',
      );
    }

    const scope: PromoScope =
      body.scope === 'subcategory' || body.scope === 'collection'
        ? body.scope
        : 'product';

    if (scope === 'product') {
      const raw = body.sku?.trim();
      if (!raw) {
        throw new BadRequestException('Sélectionnez un produit (SKU requis).');
      }
      const canonical = await this.products.resolveCanonicalSku(raw);
      if (!canonical) {
        throw new BadRequestException(`Produit inconnu pour le SKU : ${raw}`);
      }
      return this.promoModel.create({
        scope: 'product',
        sku: canonical,
        active: body.active ?? true,
        label: body.label?.trim(),
        ...(pct != null && pct > 0 ? { percentOff: pct } : {}),
        ...(fix != null && fix > 0 ? { fixedOff: fix } : {}),
      });
    }

    if (scope === 'subcategory') {
      const key = body.subCategoryKey?.trim();
      if (!key) {
        throw new BadRequestException('Choisissez une sous-catégorie.');
      }
      const ok = await this.catalogCategories.subCategoryExists(key);
      if (!ok) {
        throw new BadRequestException(
          'Cette sous-catégorie n’existe pas dans le catalogue.',
        );
      }
      return this.promoModel.create({
        scope: 'subcategory',
        subCategoryKey: key,
        active: body.active ?? true,
        label: body.label?.trim(),
        ...(pct != null && pct > 0 ? { percentOff: pct } : {}),
        ...(fix != null && fix > 0 ? { fixedOff: fix } : {}),
      });
    }

    const slug = body.collectionSlug?.trim().toLowerCase();
    if (!slug) {
      throw new BadRequestException('Choisissez une collection.');
    }
    const exists = await this.collections.slugExists(slug);
    if (!exists) {
      throw new BadRequestException('Collection introuvable.');
    }
    return this.promoModel.create({
      scope: 'collection',
      collectionSlug: slug,
      active: body.active ?? true,
      label: body.label?.trim(),
      ...(pct != null && pct > 0 ? { percentOff: pct } : {}),
      ...(fix != null && fix > 0 ? { fixedOff: fix } : {}),
    });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const r = await this.promoModel.findByIdAndDelete(id).lean().exec();
    if (!r) {
      throw new NotFoundException();
    }
    return { ok: true as const };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      scope?: PromoScope;
      sku?: string;
      subCategoryKey?: string;
      collectionSlug?: string;
      active?: boolean;
      label?: string;
      percentOff?: number;
      fixedOff?: number;
    },
  ) {
    const existing = await this.promoModel.findById(id).exec();
    if (!existing) {
      throw new NotFoundException();
    }

    const pct =
      body.percentOff != null && !Number.isNaN(Number(body.percentOff))
        ? Number(body.percentOff)
        : undefined;
    const fix =
      body.fixedOff != null && !Number.isNaN(Number(body.fixedOff))
        ? Number(body.fixedOff)
        : undefined;
    if ((pct == null || pct <= 0) && (fix == null || fix <= 0)) {
      throw new BadRequestException(
        'Indiquez une réduction en pourcentage ou un montant TND positif.',
      );
    }

    const scope: PromoScope =
      body.scope === 'subcategory' || body.scope === 'collection'
        ? body.scope
        : body.scope === 'product'
          ? 'product'
          : (existing.scope ?? 'product');

    const $set: Record<string, unknown> = {
      scope,
      active: body.active ?? existing.active ?? true,
      label: body.label?.trim() ?? '',
    };
    const $unset: Record<string, 1> = {};

    if (pct != null && pct > 0) {
      $set.percentOff = pct;
      $unset.fixedOff = 1;
    } else if (fix != null && fix > 0) {
      $set.fixedOff = fix;
      $unset.percentOff = 1;
    }

    if (scope === 'product') {
      const raw = body.sku?.trim() ?? existing.sku?.trim();
      if (!raw) {
        throw new BadRequestException('Sélectionnez un produit (SKU requis).');
      }
      const canonical = await this.products.resolveCanonicalSku(raw);
      if (!canonical) {
        throw new BadRequestException(`Produit inconnu pour le SKU : ${raw}`);
      }
      $set.sku = canonical;
      $unset.subCategoryKey = 1;
      $unset.collectionSlug = 1;
    } else if (scope === 'subcategory') {
      const key =
        body.subCategoryKey?.trim() ?? existing.subCategoryKey?.trim();
      if (!key) {
        throw new BadRequestException('Choisissez une sous-catégorie.');
      }
      const ok = await this.catalogCategories.subCategoryExists(key);
      if (!ok) {
        throw new BadRequestException(
          'Cette sous-catégorie n’existe pas dans le catalogue.',
        );
      }
      $set.subCategoryKey = key;
      $unset.sku = 1;
      $unset.collectionSlug = 1;
    } else {
      const slug = (
        body.collectionSlug?.trim() ?? existing.collectionSlug?.trim()
      )?.toLowerCase();
      if (!slug) {
        throw new BadRequestException('Choisissez une collection.');
      }
      const exists = await this.collections.slugExists(slug);
      if (!exists) {
        throw new BadRequestException('Collection introuvable.');
      }
      $set.collectionSlug = slug;
      $unset.sku = 1;
      $unset.subCategoryKey = 1;
    }

    const updated = await this.promoModel
      .findByIdAndUpdate(
        id,
        { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
        { new: true },
      )
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException();
    }
    return updated;
  }
}
