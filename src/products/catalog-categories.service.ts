import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  catalogKeyFromLabel,
  ensureUniqueCatalogKey,
} from './catalog-key.util';
import {
  CatalogCategory,
  CatalogCategoryDocument,
} from './schemas/catalog-category.schema';

export type NavCategoryInput = {
  label: string;
  visible?: boolean;
  mainKey?: string;
  subcategories: Array<{
    label: string;
    visible?: boolean;
    subKey?: string;
  }>;
};

export type CatalogCategoryRow = {
  key: string;
  label: string;
  visible: boolean;
  sortOrder: number;
  subcategories: Array<{
    key: string;
    label: string;
    visible: boolean;
    sortOrder: number;
  }>;
};

@Injectable()
export class CatalogCategoriesService {
  constructor(
    @InjectModel(CatalogCategory.name)
    private readonly model: Model<CatalogCategoryDocument>,
  ) {}

  /** Remplit les clés manquantes avant enregistrement layout / sync BDD. */
  normalizeNavCategoryKeys<T extends NavCategoryInput>(cats: T[]): T[] {
    const usedMain = new Set<string>();
    const usedSub = new Set<string>();
    return cats.map((cat) => {
      const label = cat.label.trim();
      let mainKey =
        cat.mainKey?.trim() || (label ? catalogKeyFromLabel(label) : '');
      if (mainKey) {
        mainKey = ensureUniqueCatalogKey(mainKey, usedMain);
        usedMain.add(mainKey);
      }
      return {
        ...cat,
        mainKey: mainKey || undefined,
        subcategories: cat.subcategories.map((sub) => {
          const subLabel = sub.label.trim();
          let subKey =
            sub.subKey?.trim() ||
            (subLabel ? catalogKeyFromLabel(subLabel) : '');
          if (subKey) {
            subKey = ensureUniqueCatalogKey(subKey, usedSub);
            usedSub.add(subKey);
          }
          return { ...sub, subKey: subKey || undefined };
        }),
      };
    });
  }

  async syncFromNavCategories(nav: NavCategoryInput[]): Promise<void> {
    const normalized = this.normalizeNavCategoryKeys(nav);
    const docs: CatalogCategoryRow[] = [];
    const usedMain = new Set<string>();

    for (let i = 0; i < normalized.length; i++) {
      const cat = normalized[i];
      const label = cat.label.trim();
      if (!label) continue;
      const key = cat.mainKey?.trim();
      if (!key || usedMain.has(key)) continue;
      usedMain.add(key);

      const subs: CatalogCategoryRow['subcategories'] = [];
      const usedSub = new Set<string>();
      for (let j = 0; j < cat.subcategories.length; j++) {
        const sub = cat.subcategories[j];
        const subLabel = sub.label.trim();
        if (!subLabel) continue;
        const subKey = sub.subKey?.trim();
        if (!subKey || usedSub.has(subKey)) continue;
        usedSub.add(subKey);
        subs.push({
          key: subKey,
          label: subLabel,
          visible: sub.visible !== false,
          sortOrder: j,
        });
      }

      docs.push({
        key,
        label,
        visible: cat.visible !== false,
        sortOrder: i,
        subcategories: subs,
      });
    }

    const keys = docs.map((d) => d.key);
    if (keys.length > 0) {
      await this.model.deleteMany({ key: { $nin: keys } }).exec();
    } else {
      await this.model.deleteMany({}).exec();
    }

    for (const doc of docs) {
      await this.model
        .findOneAndUpdate(
          { key: doc.key },
          {
            $set: {
              label: doc.label,
              visible: doc.visible,
              sortOrder: doc.sortOrder,
              subcategories: doc.subcategories,
            },
          },
          { upsert: true, new: true },
        )
        .exec();
    }
  }

  async listAll(): Promise<CatalogCategoryRow[]> {
    const rows = await this.model
      .find()
      .sort({ sortOrder: 1, label: 1 })
      .lean()
      .exec();
    return rows.map((r) => ({
      key: String(r.key ?? '').trim(),
      label: String(r.label ?? '').trim(),
      visible: r.visible !== false,
      sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : 0,
      subcategories: (r.subcategories ?? [])
        .map((s, idx) => ({
          key: String(s.key ?? '').trim(),
          label: String(s.label ?? '').trim(),
          visible: s.visible !== false,
          sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : idx,
        }))
        .filter((s) => s.key && s.label)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }));
  }

  async listMainCategoriesForAdmin(): Promise<
    { key: string; label: string }[]
  > {
    const rows = await this.listAll();
    return rows.map((r) => ({ key: r.key, label: r.label }));
  }

  async listSubCategoriesForAdmin(): Promise<
    { key: string; label: string; mainKey: string; mainLabel: string }[]
  > {
    const rows = await this.listAll();
    const out: {
      key: string;
      label: string;
      mainKey: string;
      mainLabel: string;
    }[] = [];
    for (const cat of rows) {
      for (const sub of cat.subcategories) {
        out.push({
          key: sub.key,
          label: sub.label,
          mainKey: cat.key,
          mainLabel: cat.label,
        });
      }
    }
    return out.sort((a, b) =>
      `${a.mainLabel} ${a.label}`.localeCompare(
        `${b.mainLabel} ${b.label}`,
        'fr',
      ),
    );
  }

  async subCategoryExists(key: string): Promise<boolean> {
    const k = key?.trim();
    if (!k) return false;
    const rows = await this.listAll();
    return rows.some((cat) => cat.subcategories.some((sub) => sub.key === k));
  }

  async listAnchorRows(): Promise<{ main: string; subs: string[] }[]> {
    const rows = await this.listAll();
    return rows.map((cat) => ({
      main: cat.key,
      subs: cat.subcategories.map((s) => s.key),
    }));
  }
}
