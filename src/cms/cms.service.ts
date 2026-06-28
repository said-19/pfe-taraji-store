import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OrdersService } from '../commerce/orders.service';
import { WishlistService } from '../commerce/wishlist.service';
import { MailService } from '../mail/mail.service';
import { ProductsService } from '../products/products.service';
import { CatalogCategoriesService } from '../products/catalog-categories.service';
import { UsersService } from '../users/users.service';
import type { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import type { UpdateSiteBestsellersDto } from './dto/site-bestsellers.dto';
import type { SubscribeNewsletterDto } from './dto/subscribe-newsletter.dto';
import type { UpdateSiteFooterDto } from './dto/site-footer.dto';
import type { UpdateSiteLayoutDto } from './dto/site-layout.dto';
import { CheckoutSettingsDto } from './dto/checkout-settings.dto';
import type { ValidateCouponDto } from './dto/validate-coupon.dto';
import {
  payloadToCheckoutConfig,
  resolveCouponDiscountTnd,
} from '../commerce/checkout-layout.util';
import {
  ClientFeedback,
  ClientFeedbackDocument,
} from './schemas/client-feedback.schema';
import {
  CLIENT_NOTIFICATION_SEGMENTS,
  ClientGlobalNotification,
  type ClientNotificationSegment,
  ClientGlobalNotificationDocument,
} from './schemas/client-global-notification.schema';
import {
  SiteBestsellers,
  SiteBestsellersDocument,
} from './schemas/site-bestsellers.schema';
import {
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
} from './schemas/newsletter-subscriber.schema';
import {
  SiteFooter,
  SiteFooterDocument,
  type SiteFooterPayload,
} from './schemas/site-footer.schema';
import {
  HOME_BLOCK_MATCH_EVENT,
  heroHomeBlockId,
  normalizeHomeBlockOrder,
  placeHomeBlockAt,
  syncHeroOrderInHomeBlocks,
} from './home-block-order.util';
import {
  SiteLayout,
  SiteLayoutDocument,
  type HomeHeroSlide,
  type SiteLayoutNavCategory,
  type SiteLayoutNavSub,
  type AuthVitrineImages,
  type SiteLayoutPayload,
} from './schemas/site-layout.schema';

const FOOTER_KEY = 'default';
const BEST_KEY = 'default';
const LAYOUT_KEY = 'default';

function defaultLayoutPayload(): SiteLayoutPayload {
  return {
    homeGalleryImages: [],
    homeAmbianceGalleryImages: [],
    homeCollectionsPlacement: 'before_testimonials',
    headerMessage:
      'Taraji Store — boutique officielle de l’Espérance Sportive de Tunis',
    headerMessages: [
      'Taraji Store — boutique officielle de l’Espérance Sportive de Tunis',
    ],
    homeFeaturedSkus: [],
    cartGoalEnabled: true,
    cartGoalType: 'free_shipping',
    cartGoalTargetTnd: 120,
    cartGoalRewardValue: 0,
    cartGoalRewardLabel: '',
    cartTitle: 'Panier',
    homeHeroSlides: [],
    navCategories: [],
    promoCodes: [],
    authVitrineImages: {},
  };
}

function mergeAuthVitrineImages(
  raw: unknown,
  fallback: AuthVitrineImages = {},
): AuthVitrineImages {
  const o =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = (key: keyof AuthVitrineImages) => {
    if (!Object.prototype.hasOwnProperty.call(o, key)) {
      return fallback[key];
    }
    const v = o[key];
    return typeof v === 'string' && v.trim() ? v.trim() : undefined;
  };
  return {
    login: pick('login'),
    register: pick('register'),
    forgotPassword: pick('forgotPassword'),
    resetPassword: pick('resetPassword'),
  };
}

function mergePromoCodesList(
  raw: unknown,
): NonNullable<SiteLayoutPayload['promoCodes']> {
  if (!Array.isArray(raw)) return [];
  const out: NonNullable<SiteLayoutPayload['promoCodes']> = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const code = typeof r.code === 'string' ? r.code.trim().toUpperCase() : '';
    if (!code) continue;
    const discountTnd =
      typeof r.discountTnd === 'number' && Number.isFinite(r.discountTnd)
        ? Math.max(0, r.discountTnd)
        : undefined;
    const discountPercent =
      typeof r.discountPercent === 'number' &&
      Number.isFinite(r.discountPercent)
        ? Math.min(100, Math.max(0, r.discountPercent))
        : undefined;
    const active = r.active !== false;
    const targetSkus = Array.isArray(r.targetSkus)
      ? r.targetSkus
          .map((x) =>
            String(x ?? '')
              .trim()
              .toUpperCase(),
          )
          .filter(Boolean)
      : [];
    const targetMainCategories = Array.isArray(r.targetMainCategories)
      ? r.targetMainCategories
          .map((x) => String(x ?? '').trim())
          .filter(Boolean)
      : [];
    const targetSubCategories = Array.isArray(r.targetSubCategories)
      ? r.targetSubCategories.map((x) => String(x ?? '').trim()).filter(Boolean)
      : [];
    const targetCollections = Array.isArray(r.targetCollections)
      ? r.targetCollections
          .map((x) =>
            String(x ?? '')
              .trim()
              .toLowerCase(),
          )
          .filter(Boolean)
      : [];
    out.push({
      code,
      discountTnd,
      discountPercent,
      active,
      targetSkus,
      targetMainCategories,
      targetSubCategories,
      targetCollections,
    });
  }
  return out;
}

const HERO_LINK_TARGETS = new Set([
  'nouveautes',
  'bestsellers',
  'catalogue',
  'collection',
  'promo',
  'featured',
  'catalog_main',
  'catalog_sub',
  'flocage',
]);

/** Parse les diapos stockées (admin) — conserve même sans image pour brouillon. */
function mergeHeroSlides(raw: unknown): HomeHeroSlide[] {
  if (!Array.isArray(raw)) return [];
  const out: HomeHeroSlide[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const imageUrl = typeof x.imageUrl === 'string' ? x.imageUrl.trim() : '';
    const id =
      typeof x.id === 'string' && x.id.trim() ? x.id.trim() : randomUUID();
    const title =
      typeof x.title === 'string' && x.title.trim() ? x.title.trim() : '';
    const buttonLabel =
      typeof x.buttonLabel === 'string' && x.buttonLabel.trim()
        ? x.buttonLabel.trim()
        : 'Découvrir';
    const lt = x.linkTarget;
    const linkTarget: HomeHeroSlide['linkTarget'] =
      typeof lt === 'string' && HERO_LINK_TARGETS.has(lt)
        ? (lt as HomeHeroSlide['linkTarget'])
        : 'catalogue';
    const kickerRaw = typeof x.kicker === 'string' ? x.kicker.trim() : '';
    const cslugRaw =
      typeof x.collectionSlug === 'string'
        ? x.collectionSlug.trim().toLowerCase()
        : '';
    const cmk =
      typeof x.catalogMainKey === 'string' ? x.catalogMainKey.trim() : '';
    const csk =
      typeof x.catalogSubKey === 'string' ? x.catalogSubKey.trim() : '';
    const needsRayon =
      linkTarget === 'catalog_main' || linkTarget === 'catalog_sub';
    out.push({
      id,
      imageUrl,
      kicker: kickerRaw || undefined,
      title,
      buttonLabel,
      linkTarget,
      collectionSlug:
        linkTarget === 'collection' && cslugRaw ? cslugRaw : undefined,
      catalogMainKey: needsRayon && cmk ? cmk : undefined,
      catalogSubKey: linkTarget === 'catalog_sub' && csk ? csk : undefined,
      visible: coerceLayoutVisible(x.visible),
    });
  }
  return out;
}

function heroSlidesForPublic(slides: HomeHeroSlide[]): HomeHeroSlide[] {
  /** Une image suffit : titre / texte peuvent être complétés côté site. */
  return slides.filter(
    (s) =>
      typeof s.imageUrl === 'string' &&
      s.imageUrl.trim().length > 0 &&
      coerceLayoutVisible(s.visible),
  );
}

function mergeLayoutPayload(raw: unknown): SiteLayoutPayload {
  const d = defaultLayoutPayload();
  if (!raw || typeof raw !== 'object') return d;
  const p = raw as Partial<SiteLayoutPayload>;
  const imgs = Array.isArray(p.homeGalleryImages)
    ? p.homeGalleryImages.filter((x): x is string => typeof x === 'string')
    : d.homeGalleryImages;
  const amb = Array.isArray(p.homeAmbianceGalleryImages)
    ? p.homeAmbianceGalleryImages.filter(
        (x): x is string => typeof x === 'string',
      )
    : d.homeAmbianceGalleryImages;
  const headerMessage =
    typeof p.headerMessage === 'string' ? p.headerMessage : d.headerMessage;
  const headerMessagesRaw = Array.isArray(p.headerMessages)
    ? p.headerMessages.filter((x): x is string => typeof x === 'string')
    : [];
  const headerMessages = headerMessagesRaw.map((s) => s.trim()).filter(Boolean);
  const firstHeaderMessage =
    headerMessages[0] ?? headerMessage.trim() ?? d.headerMessage;
  const feat = Array.isArray(p.homeFeaturedSkus)
    ? p.homeFeaturedSkus.filter((x): x is string => typeof x === 'string')
    : d.homeFeaturedSkus;
  const nav = Array.isArray(p.navCategories)
    ? p.navCategories
    : d.navCategories;
  const heroSlides = mergeHeroSlides(p.homeHeroSlides);
  return {
    homeGalleryImages: imgs.map((s) => s.trim()).filter(Boolean),
    homeAmbianceGalleryImages: amb.map((s) => s.trim()).filter(Boolean),
    homeCollectionsPlacement:
      p.homeCollectionsPlacement === 'after_gallery' ||
      p.homeCollectionsPlacement === 'after_hero' ||
      p.homeCollectionsPlacement === 'after_sections' ||
      p.homeCollectionsPlacement === 'before_testimonials'
        ? p.homeCollectionsPlacement
        : d.homeCollectionsPlacement,
    headerMessage: firstHeaderMessage || d.headerMessage,
    headerMessages:
      headerMessages.length > 0
        ? headerMessages
        : [firstHeaderMessage || d.headerMessage],
    homeFeaturedSkus: feat.map((s) => s.trim()).filter(Boolean),
    cartGoalEnabled:
      typeof p.cartGoalEnabled === 'boolean'
        ? p.cartGoalEnabled
        : defaultLayoutPayload().cartGoalEnabled,
    cartGoalType:
      p.cartGoalType === 'discount' || p.cartGoalType === 'free_shipping'
        ? p.cartGoalType
        : defaultLayoutPayload().cartGoalType,
    cartGoalTargetTnd:
      typeof p.cartGoalTargetTnd === 'number' &&
      Number.isFinite(p.cartGoalTargetTnd)
        ? Math.max(0, p.cartGoalTargetTnd)
        : defaultLayoutPayload().cartGoalTargetTnd,
    cartGoalRewardValue:
      typeof p.cartGoalRewardValue === 'number' &&
      Number.isFinite(p.cartGoalRewardValue)
        ? Math.max(0, p.cartGoalRewardValue)
        : defaultLayoutPayload().cartGoalRewardValue,
    cartGoalRewardLabel:
      typeof p.cartGoalRewardLabel === 'string'
        ? p.cartGoalRewardLabel.trim()
        : defaultLayoutPayload().cartGoalRewardLabel,
    cartTitle:
      typeof p.cartTitle === 'string' && p.cartTitle.trim()
        ? p.cartTitle.trim()
        : defaultLayoutPayload().cartTitle,
    promoCodes: mergePromoCodesList(p.promoCodes),
    homeHeroSlides: heroSlides,
    homeBlockOrder: normalizeHomeBlockOrder(
      Array.isArray(p.homeBlockOrder)
        ? p.homeBlockOrder.filter((x): x is string => typeof x === 'string')
        : undefined,
      heroSlides.map((s) => s.id),
    ),
    navCategories: nav
      .filter(
        (c) =>
          c &&
          typeof c === 'object' &&
          typeof c.id === 'string' &&
          typeof c.label === 'string',
      )
      .map((c) => ({
        ...c,
        subcategories: Array.isArray(c.subcategories)
          ? c.subcategories.filter(
              (s) =>
                s &&
                typeof s === 'object' &&
                typeof s.id === 'string' &&
                typeof s.label === 'string',
            )
          : [],
      })),
    authVitrineImages: mergeAuthVitrineImages(
      p.authVitrineImages,
      d.authVitrineImages,
    ),
  };
}

function resolveSubHref(
  cat: SiteLayoutNavCategory,
  sub: SiteLayoutNavSub,
): string {
  const ch = (sub.customHref ?? '').trim();
  if (ch) return ch;
  const cslug = (sub.collectionSlug ?? '').trim().toLowerCase();
  if (cslug) return `/collection/${encodeURIComponent(cslug)}`;
  const mk = (cat.mainKey ?? '').trim();
  const sk = (sub.subKey ?? '').trim();
  if (mk && sk)
    return `/catalogue?main=${encodeURIComponent(mk)}&sub=${encodeURIComponent(sk)}`;
  return '/catalogue';
}

function coerceLayoutVisible(v: unknown): boolean {
  if (v === true || v === 'true' || v === 1 || v === '1') return true;
  if (v === false || v === 'false' || v === 0 || v === '0') return false;
  return true;
}

function normalizeStoredLayoutPayload(p: SiteLayoutPayload): SiteLayoutPayload {
  return {
    homeGalleryImages: (p.homeGalleryImages ?? [])
      .map((s) => String(s ?? '').trim())
      .filter(Boolean),
    homeAmbianceGalleryImages: (p.homeAmbianceGalleryImages ?? [])
      .map((s) => String(s ?? '').trim())
      .filter(Boolean),
    homeCollectionsPlacement:
      p.homeCollectionsPlacement === 'after_gallery' ||
      p.homeCollectionsPlacement === 'after_hero' ||
      p.homeCollectionsPlacement === 'after_sections' ||
      p.homeCollectionsPlacement === 'before_testimonials'
        ? p.homeCollectionsPlacement
        : defaultLayoutPayload().homeCollectionsPlacement,
    headerMessage:
      String(p.headerMessage ?? '').trim() ||
      defaultLayoutPayload().headerMessage,
    headerMessages:
      (p.headerMessages ?? [])
        .map((s) => String(s ?? '').trim())
        .filter(Boolean).length > 0
        ? (p.headerMessages ?? [])
            .map((s) => String(s ?? '').trim())
            .filter(Boolean)
        : [
            String(p.headerMessage ?? '').trim() ||
              defaultLayoutPayload().headerMessage,
          ],
    homeFeaturedSkus: (p.homeFeaturedSkus ?? [])
      .map((s) => String(s ?? '').trim())
      .filter(Boolean),
    cartGoalEnabled:
      typeof p.cartGoalEnabled === 'boolean'
        ? p.cartGoalEnabled
        : defaultLayoutPayload().cartGoalEnabled,
    cartGoalType:
      p.cartGoalType === 'discount' || p.cartGoalType === 'free_shipping'
        ? p.cartGoalType
        : defaultLayoutPayload().cartGoalType,
    cartGoalTargetTnd:
      typeof p.cartGoalTargetTnd === 'number' &&
      Number.isFinite(p.cartGoalTargetTnd)
        ? Math.max(0, p.cartGoalTargetTnd)
        : defaultLayoutPayload().cartGoalTargetTnd,
    cartGoalRewardValue:
      typeof p.cartGoalRewardValue === 'number' &&
      Number.isFinite(p.cartGoalRewardValue)
        ? Math.max(0, p.cartGoalRewardValue)
        : defaultLayoutPayload().cartGoalRewardValue,
    cartGoalRewardLabel:
      typeof p.cartGoalRewardLabel === 'string'
        ? p.cartGoalRewardLabel.trim()
        : defaultLayoutPayload().cartGoalRewardLabel,
    cartTitle:
      typeof p.cartTitle === 'string' && p.cartTitle.trim()
        ? p.cartTitle.trim()
        : defaultLayoutPayload().cartTitle,
    promoCodes: mergePromoCodesList(p.promoCodes),
    homeHeroSlides: mergeHeroSlides(
      (p as { homeHeroSlides?: unknown }).homeHeroSlides,
    ),
    homeBlockOrder: normalizeHomeBlockOrder(
      p.homeBlockOrder,
      mergeHeroSlides((p as { homeHeroSlides?: unknown }).homeHeroSlides).map(
        (s) => s.id,
      ),
    ),
    navCategories: (p.navCategories ?? []).map((c) => ({
      id: String(c.id ?? randomUUID()),
      label: String(c.label ?? ''),
      visible: coerceLayoutVisible(c.visible),
      mainKey: (c.mainKey ?? '').trim() || undefined,
      customHref: (c.customHref ?? '').trim() || undefined,
      collectionSlug:
        (c.collectionSlug ?? '').trim().toLowerCase() || undefined,
      subcategories: (c.subcategories ?? []).map((s) => ({
        id: String(s.id ?? randomUUID()),
        label: String(s.label ?? ''),
        visible: coerceLayoutVisible(s.visible),
        subKey: (s.subKey ?? '').trim() || undefined,
        customHref: (s.customHref ?? '').trim() || undefined,
        collectionSlug:
          (s.collectionSlug ?? '').trim().toLowerCase() || undefined,
      })),
    })),
    authVitrineImages: mergeAuthVitrineImages(p.authVitrineImages),
  };
}

function resolveCategoryHref(cat: SiteLayoutNavCategory): string {
  const ch = (cat.customHref ?? '').trim();
  if (ch) return ch;
  const cslug = (cat.collectionSlug ?? '').trim().toLowerCase();
  if (cslug) return `/collection/${encodeURIComponent(cslug)}`;
  const mk = (cat.mainKey ?? '').trim();
  if (mk) return `/catalogue?main=${encodeURIComponent(mk)}`;
  const vis = cat.subcategories.filter((s) => s.visible);
  for (const s of vis) {
    const h = resolveSubHref(cat, s);
    if (h !== '/catalogue') return h;
  }
  return '/catalogue';
}

const defaultFooterPayload = (): SiteFooterPayload => ({
  brandLine:
    'Taraji Store — boutique officielle de l’Espérance Sportive de Tunis.',
  shopLinks: [{ label: 'Promotions', href: '/catalogue?promo=1' }],
  socialHeading: 'Suivez-nous',
  socialLinks: [
    { label: 'Facebook', href: 'https://www.facebook.com/' },
    { label: 'Instagram', href: 'https://www.instagram.com/' },
  ],
  infoHeading: 'Informations',
  infoLinks: [],
  contactHeading: 'Contactez-nous',
  phone: '+216 71 906 499',
  email: 'contact@taraji-store.com',
  accountHeading: 'Mon compte',
  accountLinks: [
    { label: 'Conditions générales', href: '/legal/cgv' },
    { label: 'Politique de confidentialité', href: '/legal/confidentialite' },
    { label: 'Livraison', href: '/legal/livraison' },
  ],
  boutiques: [],
  newsletterTitle: 'Newsletter Taraji Store',
  newsletterConsentText:
    'En indiquant votre e-mail, vous acceptez de recevoir la newsletter Taraji Store (offres, nouveautés, événements). Consultez nos conditions générales et notre politique de confidentialité. Vous pourrez vous désinscrire à tout moment.',
  legalCgvHtml:
    '<p>Texte des conditions générales de vente — à compléter depuis l’administration (Pied de page site).</p>',
  legalPrivacyHtml:
    '<p>Politique de confidentialité — à compléter depuis l’administration.</p>',
  legalLivraisonHtml:
    '<p>Informations livraison — à compléter depuis l’administration.</p>',
});

function coerceBoutiques(raw: unknown): SiteFooterPayload['boutiques'] {
  if (Array.isArray(raw)) return raw as SiteFooterPayload['boutiques'];
  if (raw && typeof raw === 'object') {
    const vals = Object.values(raw as Record<string, unknown>);
    if (
      vals.length > 0 &&
      vals.every(
        (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
      )
    ) {
      return vals as SiteFooterPayload['boutiques'];
    }
  }
  return [];
}

function pickBoutiques(
  p: Partial<SiteFooterPayload>,
  d: SiteFooterPayload,
): SiteFooterPayload['boutiques'] {
  if (p.boutiques == null) return d.boutiques;
  if (Array.isArray(p.boutiques)) return p.boutiques;
  return coerceBoutiques(p.boutiques);
}

function normalizeBoutiqueMapFields(
  mapEmbedUrl: string | undefined,
  directionsUrl: string | undefined,
  address: string | undefined,
): { mapEmbedUrl?: string; directionsUrl?: string } {
  let m = (mapEmbedUrl ?? '').trim();
  let d = (directionsUrl ?? '').trim();
  const isEmbed = m.includes('/maps/embed') || m.includes('output=embed');
  const looksLikeMapsLink =
    /google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(m);
  if (m && !isEmbed && looksLikeMapsLink && !d) {
    d = m;
    m = '';
  }
  const addr = (address ?? '').trim();
  if (!d && addr) {
    d = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  }
  return {
    mapEmbedUrl: m || undefined,
    directionsUrl: d || undefined,
  };
}

function mergeFooterPayload(raw: unknown): SiteFooterPayload {
  const d = defaultFooterPayload();
  if (!raw || typeof raw !== 'object') return d;
  const p = raw as Partial<SiteFooterPayload>;
  return {
    ...d,
    ...p,
    brandLine: p.brandLine ?? d.brandLine,
    shopLinks: p.shopLinks?.length ? p.shopLinks : d.shopLinks,
    socialHeading: p.socialHeading ?? d.socialHeading,
    socialLinks: p.socialLinks?.length ? p.socialLinks : d.socialLinks,
    infoHeading: p.infoHeading ?? d.infoHeading,
    infoLinks: p.infoLinks?.length ? p.infoLinks : d.infoLinks,
    contactHeading: p.contactHeading ?? d.contactHeading,
    phone: p.phone ?? d.phone,
    email: p.email ?? d.email,
    accountHeading: p.accountHeading ?? d.accountHeading,
    accountLinks: p.accountLinks?.length ? p.accountLinks : d.accountLinks,
    boutiques: pickBoutiques(p, d),
    newsletterTitle: p.newsletterTitle ?? d.newsletterTitle,
    newsletterConsentText: p.newsletterConsentText ?? d.newsletterConsentText,
    legalCgvHtml: p.legalCgvHtml ?? d.legalCgvHtml,
    legalPrivacyHtml: p.legalPrivacyHtml ?? d.legalPrivacyHtml,
    legalLivraisonHtml: p.legalLivraisonHtml ?? d.legalLivraisonHtml,
  };
}

@Injectable()
export class CmsService implements OnModuleInit {
  private readonly logger = new Logger(CmsService.name);

  constructor(
    @InjectModel(ClientGlobalNotification.name)
    private readonly notifModel: Model<ClientGlobalNotificationDocument>,
    @InjectModel(SiteLayout.name)
    private readonly layoutModel: Model<SiteLayoutDocument>,
    @InjectModel(SiteFooter.name)
    private readonly footerModel: Model<SiteFooterDocument>,
    @InjectModel(SiteBestsellers.name)
    private readonly bestsellersModel: Model<SiteBestsellersDocument>,
    @InjectModel(ClientFeedback.name)
    private readonly feedbackModel: Model<ClientFeedbackDocument>,
    @InjectModel(NewsletterSubscriber.name)
    private readonly newsletterModel: Model<NewsletterSubscriberDocument>,
    private readonly products: ProductsService,
    private readonly users: UsersService,
    private readonly orders: OrdersService,
    private readonly wishlist: WishlistService,
    private readonly mail: MailService,
    private readonly catalogCategories: CatalogCategoriesService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureDefaultFooter();
      await this.ensureDefaultBestsellers();
      await this.ensureDefaultLayout();
      await this.ensureTenuesMatchMaillotTroisiemeInNav();
      await this.syncCatalogFromLayout();
    } catch (e) {
      this.logger.warn(`CMS init : ${String(e)}`);
    }
  }

  private async syncCatalogFromLayout(): Promise<void> {
    const layout = await this.getAdminLayout();
    await this.catalogCategories.syncFromNavCategories(layout.navCategories);
  }

  private async ensureDefaultLayout(): Promise<void> {
    const existing = await this.layoutModel.findOne({ key: LAYOUT_KEY }).exec();
    if (existing) return;
    const menu = await this.products.getMenu();
    const navCategories: SiteLayoutNavCategory[] = menu.categories.map(
      (row) => ({
        id: randomUUID(),
        label: row.label,
        visible: true,
        mainKey: row.key,
        customHref: undefined,
        subcategories: row.subcategories.map((s) => ({
          id: randomUUID(),
          label: s.label,
          visible: true,
          subKey: s.key,
          customHref: undefined,
        })),
      }),
    );
    await this.layoutModel.create({
      key: LAYOUT_KEY,
      payload: {
        homeGalleryImages: [],
        homeAmbianceGalleryImages: [],
        headerMessage: defaultLayoutPayload().headerMessage,
        headerMessages: defaultLayoutPayload().headerMessages,
        homeFeaturedSkus: [],
        homeHeroSlides: [],
        navCategories,
      },
    });
    this.logger.log('Mise en page site (menu + galerie) créée.');
  }

  /** Assure « Maillot troisième » juste avant « Maillot quatrième » dans Tenues de match. */
  private async ensureTenuesMatchMaillotTroisiemeInNav(): Promise<void> {
    const doc = await this.layoutModel.findOne({ key: LAYOUT_KEY }).exec();
    if (!doc?.payload) return;

    const payload = normalizeStoredLayoutPayload(
      mergeLayoutPayload(doc.payload),
    );
    const nav = [...(payload.navCategories ?? [])];
    const catIdx = nav.findIndex(
      (c) =>
        c.mainKey === 'tenues_de_match' ||
        /tenues de match/i.test(String(c.label ?? '')),
    );
    if (catIdx < 0) return;

    const TROIS_KEY = 'tenues_troisieme';
    const QUATRE_KEY = 'tenues_quatrieme';
    const TROIS_LABEL = 'Maillot troisième';
    const QUATRE_LABEL = 'Maillot quatrième';

    const cat = {
      ...nav[catIdx],
      subcategories: [...(nav[catIdx].subcategories ?? [])],
    };
    const subs = cat.subcategories.map((s) => ({ ...s }));

    let troisiemeIdx = subs.findIndex(
      (s) =>
        s.subKey === TROIS_KEY || /troisi[eè]me/i.test(String(s.label ?? '')),
    );
    if (troisiemeIdx < 0) {
      subs.push({
        id: randomUUID(),
        label: TROIS_LABEL,
        visible: true,
        subKey: TROIS_KEY,
      });
      troisiemeIdx = subs.length - 1;
    } else {
      subs[troisiemeIdx] = {
        ...subs[troisiemeIdx],
        label: TROIS_LABEL,
        subKey: TROIS_KEY,
        visible: subs[troisiemeIdx].visible !== false,
      };
    }

    const quatriemeIdx = subs.findIndex(
      (s) =>
        s.subKey === QUATRE_KEY || /quatri[eè]me/i.test(String(s.label ?? '')),
    );
    if (quatriemeIdx >= 0) {
      subs[quatriemeIdx] = {
        ...subs[quatriemeIdx],
        label: QUATRE_LABEL,
        subKey: QUATRE_KEY,
      };
    }

    const troisieme = subs.splice(troisiemeIdx, 1)[0];
    const insertAt = subs.findIndex((s) => s.subKey === QUATRE_KEY);
    if (insertAt >= 0) {
      subs.splice(insertAt, 0, troisieme);
    } else {
      subs.push(troisieme);
    }

    const changed =
      JSON.stringify(nav[catIdx].subcategories) !== JSON.stringify(subs);
    if (!changed) return;

    nav[catIdx] = { ...cat, subcategories: subs };
    const normalized = normalizeStoredLayoutPayload({
      ...payload,
      navCategories: nav,
    });
    await this.layoutModel
      .findOneAndUpdate({ key: LAYOUT_KEY }, { $set: { payload: normalized } })
      .exec();
    await this.catalogCategories.syncFromNavCategories(
      normalized.navCategories,
    );
    this.logger.log(
      'Menu header : Maillot troisième placé avant Maillot quatrième (Tenues de match).',
    );
  }

  async getPublicSiteLayout(): Promise<{
    homeGalleryImages: string[];
    homeAmbianceGalleryImages: string[];
    homeCollectionsPlacement?:
      | 'after_gallery'
      | 'after_hero'
      | 'after_sections'
      | 'before_testimonials';
    homeHeroSlides: HomeHeroSlide[];
    homeBlockOrder: string[];
    headerMessage: string;
    headerMessages: string[];
    homeFeaturedSkus: string[];
    cartGoalEnabled?: boolean;
    cartGoalType?: 'free_shipping' | 'discount';
    cartGoalTargetTnd?: number;
    cartGoalRewardValue?: number;
    cartGoalRewardLabel?: string;
    cartTitle?: string;
    headerNav: Array<{
      key: string;
      label: string;
      href: string;
      subcategories: Array<{ key: string; label: string; href: string }>;
    }>;
    authVitrineImages: AuthVitrineImages;
  }> {
    await this.ensureDefaultLayout();
    const doc = await this.layoutModel
      .findOne({ key: LAYOUT_KEY })
      .lean()
      .exec();
    const payload = normalizeStoredLayoutPayload(
      mergeLayoutPayload(doc?.payload),
    );
    const headerNav = payload.navCategories
      .filter((c) => c.visible)
      .map((c) => ({
        key: c.id,
        label: c.label,
        href: resolveCategoryHref(c),
        subcategories: c.subcategories
          .filter((s) => s.visible)
          .map((s) => ({
            key: s.id,
            label: s.label,
            href: resolveSubHref(c, s),
          })),
      }));
    return {
      homeGalleryImages: payload.homeGalleryImages,
      homeAmbianceGalleryImages: payload.homeAmbianceGalleryImages,
      homeCollectionsPlacement: payload.homeCollectionsPlacement,
      homeHeroSlides: heroSlidesForPublic(payload.homeHeroSlides ?? []),
      homeBlockOrder: normalizeHomeBlockOrder(
        payload.homeBlockOrder,
        heroSlidesForPublic(payload.homeHeroSlides ?? []).map((s) => s.id),
      ),
      headerMessage: payload.headerMessage,
      headerMessages: payload.headerMessages,
      homeFeaturedSkus: payload.homeFeaturedSkus,
      cartGoalEnabled: payload.cartGoalEnabled,
      cartGoalType: payload.cartGoalType,
      cartGoalTargetTnd: payload.cartGoalTargetTnd,
      cartGoalRewardValue: payload.cartGoalRewardValue,
      cartGoalRewardLabel: payload.cartGoalRewardLabel,
      cartTitle: payload.cartTitle,
      headerNav,
      authVitrineImages: payload.authVitrineImages ?? {},
    };
  }

  async getAdminLayout(): Promise<SiteLayoutPayload> {
    await this.ensureDefaultLayout();
    const doc = await this.layoutModel
      .findOne({ key: LAYOUT_KEY })
      .lean()
      .exec();
    return normalizeStoredLayoutPayload(mergeLayoutPayload(doc?.payload));
  }

  async updateLayout(dto: UpdateSiteLayoutDto): Promise<SiteLayoutPayload> {
    const prev = await this.getAdminLayout();
    const homeGalleryImages = dto.homeGalleryImages
      .map((s) => s.trim())
      .filter(Boolean);
    const homeAmbianceGalleryImages =
      dto.homeAmbianceGalleryImages !== undefined
        ? (dto.homeAmbianceGalleryImages ?? [])
            .map((s) => s.trim())
            .filter(Boolean)
        : (prev.homeAmbianceGalleryImages ?? []);
    const homeCollectionsPlacement =
      dto.homeCollectionsPlacement ??
      prev.homeCollectionsPlacement ??
      defaultLayoutPayload().homeCollectionsPlacement;
    const headerMessage =
      dto.headerMessage?.trim() || defaultLayoutPayload().headerMessage;
    const headerMessages = (dto.headerMessages ?? [])
      .map((s) => s.trim())
      .filter(Boolean);
    const homeFeaturedSkus = (dto.homeFeaturedSkus ?? [])
      .map((s) => s.trim())
      .filter(Boolean);
    const cartGoalEnabled =
      dto.cartGoalEnabled ??
      prev.cartGoalEnabled ??
      defaultLayoutPayload().cartGoalEnabled;
    const cartGoalType =
      dto.cartGoalType ??
      prev.cartGoalType ??
      defaultLayoutPayload().cartGoalType;
    const cartGoalTargetTnd =
      dto.cartGoalTargetTnd ??
      prev.cartGoalTargetTnd ??
      defaultLayoutPayload().cartGoalTargetTnd;
    const cartGoalRewardValue =
      dto.cartGoalRewardValue ??
      prev.cartGoalRewardValue ??
      defaultLayoutPayload().cartGoalRewardValue;
    const cartGoalRewardLabel =
      dto.cartGoalRewardLabel?.trim() ??
      prev.cartGoalRewardLabel ??
      defaultLayoutPayload().cartGoalRewardLabel;
    const cartTitle =
      dto.cartTitle?.trim() ??
      prev.cartTitle ??
      defaultLayoutPayload().cartTitle;
    const promoCodes =
      dto.promoCodes !== undefined
        ? mergePromoCodesList(dto.promoCodes)
        : mergePromoCodesList(prev.promoCodes);
    const homeHeroSlides: HomeHeroSlide[] =
      dto.homeHeroSlides !== undefined
        ? (dto.homeHeroSlides ?? []).map((h) => {
            const lt = h.linkTarget;
            const cmk = (h.catalogMainKey ?? '').trim();
            const csk = (h.catalogSubKey ?? '').trim();
            return {
              id: h.id.trim() || randomUUID(),
              imageUrl: h.imageUrl.trim(),
              kicker: h.kicker?.trim() || undefined,
              title: h.title.trim(),
              buttonLabel: (h.buttonLabel ?? 'Découvrir').trim() || 'Découvrir',
              linkTarget: lt,
              collectionSlug:
                lt === 'collection'
                  ? (h.collectionSlug ?? '').trim().toLowerCase() || undefined
                  : undefined,
              catalogMainKey:
                (lt === 'catalog_main' || lt === 'catalog_sub') && cmk
                  ? cmk
                  : undefined,
              catalogSubKey: lt === 'catalog_sub' && csk ? csk : undefined,
              visible: coerceLayoutVisible(h.visible),
            };
          })
        : (prev.homeHeroSlides ?? []);
    const heroIds = homeHeroSlides.map((s) => s.id);
    let homeBlockOrder =
      dto.homeBlockOrder !== undefined
        ? normalizeHomeBlockOrder(dto.homeBlockOrder, heroIds)
        : syncHeroOrderInHomeBlocks(prev.homeBlockOrder ?? [], heroIds);
    if (dto.homeHeroSlides !== undefined && dto.homeBlockOrder === undefined) {
      const prevIds = new Set((prev.homeHeroSlides ?? []).map((s) => s.id));
      for (const id of heroIds) {
        if (!prevIds.has(id)) {
          homeBlockOrder = [...homeBlockOrder, heroHomeBlockId(id)];
        }
      }
      const nextIdSet = new Set(heroIds);
      homeBlockOrder = homeBlockOrder.filter((bid) => {
        if (!bid.startsWith('hero:')) return true;
        return nextIdSet.has(bid.slice(5));
      });
      homeBlockOrder = normalizeHomeBlockOrder(homeBlockOrder, heroIds);
    }
    const navCategories: SiteLayoutNavCategory[] =
      this.catalogCategories.normalizeNavCategoryKeys(
        dto.navCategories.map((c) => ({
          id: c.id.trim(),
          label: c.label.trim(),
          visible: c.visible,
          mainKey: c.mainKey?.trim() || undefined,
          customHref: c.customHref?.trim() || undefined,
          collectionSlug: c.collectionSlug?.trim().toLowerCase() || undefined,
          subcategories: c.subcategories.map((s) => ({
            id: s.id.trim(),
            label: s.label.trim(),
            visible: s.visible,
            subKey: s.subKey?.trim() || undefined,
            customHref: s.customHref?.trim() || undefined,
            collectionSlug: s.collectionSlug?.trim().toLowerCase() || undefined,
          })),
        })),
      );
    const authVitrineImages =
      dto.authVitrineImages !== undefined
        ? mergeAuthVitrineImages(dto.authVitrineImages, prev.authVitrineImages)
        : (prev.authVitrineImages ?? {});
    const payload: SiteLayoutPayload = {
      homeGalleryImages,
      homeAmbianceGalleryImages,
      homeCollectionsPlacement,
      headerMessage: headerMessages[0] ?? headerMessage,
      headerMessages:
        headerMessages.length > 0 ? headerMessages : [headerMessage],
      homeFeaturedSkus,
      cartGoalEnabled,
      cartGoalType,
      cartGoalTargetTnd,
      cartGoalRewardValue,
      cartGoalRewardLabel,
      cartTitle,
      promoCodes,
      homeHeroSlides,
      homeBlockOrder,
      navCategories,
      authVitrineImages,
    };
    const normalized = normalizeStoredLayoutPayload(payload);
    await this.layoutModel
      .findOneAndUpdate(
        { key: LAYOUT_KEY },
        { $set: { payload: normalized } },
        { upsert: true, new: true },
      )
      .exec();
    await this.catalogCategories.syncFromNavCategories(
      normalized.navCategories,
    );
    return normalized;
  }

  /** Place le bloc événement match à l’index demandé (création / édition admin). */
  async placeMatchEventHomeBlock(index: number): Promise<void> {
    const prev = await this.getAdminLayout();
    const heroIds = (prev.homeHeroSlides ?? []).map((s) => s.id);
    const homeBlockOrder = placeHomeBlockAt(
      prev.homeBlockOrder ?? [],
      HOME_BLOCK_MATCH_EVENT,
      index,
      heroIds,
    );
    const payload: SiteLayoutPayload = {
      ...prev,
      homeBlockOrder,
    };
    const normalized = normalizeStoredLayoutPayload(payload);
    await this.layoutModel
      .findOneAndUpdate(
        { key: LAYOUT_KEY },
        { $set: { payload: normalized } },
        { upsert: true },
      )
      .exec();
  }

  async validateCouponForCart(dto: ValidateCouponDto): Promise<{
    valid: boolean;
    discountTnd: number;
    message?: string;
  }> {
    await this.ensureDefaultLayout();
    const doc = await this.layoutModel
      .findOne({ key: LAYOUT_KEY })
      .lean()
      .exec();
    const payload = normalizeStoredLayoutPayload(
      mergeLayoutPayload(doc?.payload),
    );
    const cfg = payloadToCheckoutConfig(payload);
    const code = dto.code?.trim();
    if (!code) {
      return { valid: false, discountTnd: 0, message: 'Code vide.' };
    }
    let targetedSubtotal = 0;
    if (Array.isArray(dto.items) && dto.items.length > 0) {
      const facts = await this.products.listPromoFactsForSkus(
        dto.items.map((x) => x.sku),
      );
      const codeUp = code.toUpperCase();
      const row = cfg.promoCodes.find(
        (x) => x.active !== false && x.code === codeUp,
      );
      if (row) {
        const hasTargets =
          (row.targetSkus?.length ?? 0) > 0 ||
          (row.targetMainCategories?.length ?? 0) > 0 ||
          (row.targetSubCategories?.length ?? 0) > 0 ||
          (row.targetCollections?.length ?? 0) > 0;
        if (!hasTargets) {
          return {
            valid: false,
            discountTnd: 0,
            message: 'Ce code promo doit cibler des produits ou catégories.',
          };
        }
        const skuSet = new Set(
          (row.targetSkus ?? []).map((x) => x.toUpperCase()),
        );
        const mainSet = new Set(row.targetMainCategories ?? []);
        const subSet = new Set(row.targetSubCategories ?? []);
        const colSet = new Set(
          (row.targetCollections ?? []).map((x) => x.toLowerCase()),
        );
        for (const item of dto.items) {
          const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
          const unit = Math.max(0, Number(item.unitPrice) || 0);
          if (!qty || !unit) continue;
          const skuUp = String(item.sku ?? '')
            .trim()
            .toUpperCase();
          const fact = facts.get(skuUp);
          if (!fact) continue;
          const matches =
            skuSet.has(skuUp) ||
            (fact.mainCategory ? mainSet.has(fact.mainCategory) : false) ||
            (fact.subCategory ? subSet.has(fact.subCategory) : false) ||
            (fact.collectionSlug
              ? colSet.has(fact.collectionSlug.toLowerCase())
              : false);
          if (matches) targetedSubtotal += qty * unit;
        }
        targetedSubtotal = Math.round(targetedSubtotal * 100) / 100;
        if (targetedSubtotal <= 0) {
          return {
            valid: false,
            discountTnd: 0,
            message: 'Aucun article éligible dans votre panier pour ce code.',
          };
        }
      }
    }
    const { discountTnd, matchedCode } = resolveCouponDiscountTnd(
      dto.subtotalTnd,
      code,
      cfg.promoCodes,
      targetedSubtotal,
    );
    if (!matchedCode) {
      return {
        valid: false,
        discountTnd: 0,
        message: 'Code promo introuvable ou inactif.',
      };
    }
    return { valid: true, discountTnd };
  }

  async getCheckoutSettingsAdmin(): Promise<{
    cartGoalEnabled: boolean;
    cartGoalType: 'free_shipping' | 'discount';
    cartGoalTargetTnd: number;
    cartGoalRewardValue: number;
    cartGoalRewardLabel: string;
    cartTitle: string;
    promoCodes: NonNullable<SiteLayoutPayload['promoCodes']>;
  }> {
    const p = await this.getAdminLayout();
    return {
      cartGoalEnabled: p.cartGoalEnabled === true,
      cartGoalType:
        p.cartGoalType === 'discount' ? 'discount' : 'free_shipping',
      cartGoalTargetTnd:
        typeof p.cartGoalTargetTnd === 'number' &&
        Number.isFinite(p.cartGoalTargetTnd)
          ? Math.max(0, p.cartGoalTargetTnd)
          : Math.max(0, defaultLayoutPayload().cartGoalTargetTnd ?? 120),
      cartGoalRewardValue:
        typeof p.cartGoalRewardValue === 'number' &&
        Number.isFinite(p.cartGoalRewardValue)
          ? Math.max(0, p.cartGoalRewardValue)
          : 0,
      cartGoalRewardLabel: p.cartGoalRewardLabel?.trim() ?? '',
      cartTitle:
        p.cartTitle?.trim() || defaultLayoutPayload().cartTitle || 'Panier',
      promoCodes: mergePromoCodesList(p.promoCodes),
    };
  }

  async updateCheckoutSettings(
    dto: CheckoutSettingsDto,
  ): Promise<SiteLayoutPayload> {
    const prev = await this.getAdminLayout();
    const cartGoalEnabled =
      dto.cartGoalEnabled ??
      prev.cartGoalEnabled ??
      defaultLayoutPayload().cartGoalEnabled;
    const cartGoalType =
      dto.cartGoalType ??
      prev.cartGoalType ??
      defaultLayoutPayload().cartGoalType;
    const cartGoalTargetTnd =
      dto.cartGoalTargetTnd ??
      prev.cartGoalTargetTnd ??
      defaultLayoutPayload().cartGoalTargetTnd;
    const cartGoalRewardValue =
      dto.cartGoalRewardValue ??
      prev.cartGoalRewardValue ??
      defaultLayoutPayload().cartGoalRewardValue;
    const cartGoalRewardLabel =
      dto.cartGoalRewardLabel?.trim() ??
      prev.cartGoalRewardLabel ??
      defaultLayoutPayload().cartGoalRewardLabel;
    const cartTitle =
      dto.cartTitle?.trim() ??
      prev.cartTitle ??
      defaultLayoutPayload().cartTitle;
    const promoCodes =
      dto.promoCodes !== undefined
        ? mergePromoCodesList(dto.promoCodes)
        : mergePromoCodesList(prev.promoCodes);
    for (const row of promoCodes) {
      const hasTargets =
        (row.targetSkus?.length ?? 0) > 0 ||
        (row.targetMainCategories?.length ?? 0) > 0 ||
        (row.targetSubCategories?.length ?? 0) > 0 ||
        (row.targetCollections?.length ?? 0) > 0;
      if (!hasTargets) {
        throw new BadRequestException(
          `Le code ${row.code} doit cibler au moins un produit, une catégorie ou une collection.`,
        );
      }
    }
    const merged: SiteLayoutPayload = {
      ...prev,
      cartGoalEnabled,
      cartGoalType,
      cartGoalTargetTnd,
      cartGoalRewardValue,
      cartGoalRewardLabel,
      cartTitle,
      promoCodes,
    };
    const normalized = normalizeStoredLayoutPayload(merged);
    await this.layoutModel
      .findOneAndUpdate(
        { key: LAYOUT_KEY },
        { $set: { payload: normalized } },
        { upsert: true, new: true },
      )
      .exec();
    return normalized;
  }

  private async ensureDefaultBestsellers(): Promise<void> {
    const existing = await this.bestsellersModel
      .findOne({ key: BEST_KEY })
      .exec();
    if (existing) return;
    await this.bestsellersModel.create({ key: BEST_KEY, skus: [] });
  }

  async getBestsellerSkus(): Promise<string[]> {
    await this.ensureDefaultBestsellers();
    const doc = await this.bestsellersModel
      .findOne({ key: BEST_KEY })
      .lean()
      .exec();
    return doc?.skus ?? [];
  }

  async updateBestsellers(dto: UpdateSiteBestsellersDto): Promise<string[]> {
    const skus = dto.skus.map((s) => s.trim()).filter(Boolean);
    await this.bestsellersModel
      .findOneAndUpdate(
        { key: BEST_KEY },
        { $set: { skus } },
        { upsert: true, new: true },
      )
      .exec();
    return skus;
  }

  async getPublicBestsellers(): Promise<unknown[]> {
    const skus = await this.getBestsellerSkus();
    return this.products.findPublicBySkusOrdered(skus);
  }

  async submitFeedback(dto: SubmitFeedbackDto): Promise<{ ok: true }> {
    await this.feedbackModel.create({
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      email: dto.email.trim().toLowerCase(),
      message: dto.message.trim(),
    });
    return { ok: true };
  }

  async listFeedbackForAdmin(limit = 100) {
    const docs = await this.feedbackModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((d) => {
      const row = d as typeof d & { createdAt?: Date };
      return {
        _id: String(d._id),
        fullName: d.fullName,
        phone: d.phone,
        email: d.email,
        message: d.message,
        createdAt: row.createdAt,
      };
    });
  }

  private async ensureDefaultFooter(): Promise<void> {
    const existing = await this.footerModel.findOne({ key: FOOTER_KEY }).exec();
    if (existing) return;
    await this.footerModel.create({
      key: FOOTER_KEY,
      payload: defaultFooterPayload(),
    });
    this.logger.log('Pied de page par défaut créé.');
  }

  async getPublicFooter(): Promise<SiteFooterPayload> {
    await this.ensureDefaultFooter();
    const doc = await this.footerModel
      .findOne({ key: FOOTER_KEY })
      .lean()
      .exec();
    if (!doc?.payload) return defaultFooterPayload();
    const merged = mergeFooterPayload(doc.payload);
    const needIds = merged.boutiques.some((b) => !b.id?.trim());
    if (needIds) {
      const boutiques = merged.boutiques.map((b) => ({
        ...b,
        id: b.id?.trim() || randomUUID(),
      }));
      await this.footerModel
        .findOneAndUpdate(
          { key: FOOTER_KEY },
          { $set: { 'payload.boutiques': boutiques } },
        )
        .exec();
      return { ...merged, boutiques };
    }
    return merged;
  }

  async getPublicLegal(): Promise<{
    cgv: string;
    confidentialite: string;
    livraison: string;
  }> {
    const f = await this.getPublicFooter();
    return {
      cgv: f.legalCgvHtml,
      confidentialite: f.legalPrivacyHtml,
      livraison: f.legalLivraisonHtml,
    };
  }

  async subscribeNewsletter(
    dto: SubscribeNewsletterDto,
  ): Promise<{ ok: true }> {
    if (!dto.consent) {
      throw new BadRequestException(
        'Le consentement est requis pour s’inscrire.',
      );
    }
    const email = dto.email.trim().toLowerCase();
    await this.newsletterModel
      .findOneAndUpdate(
        { email },
        { email, consent: true },
        { upsert: true, new: true },
      )
      .exec();
    return { ok: true };
  }

  async listNewsletterSubscribers(limit = 500) {
    const docs = await this.newsletterModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((d) => {
      const row = d as typeof d & { createdAt?: Date };
      return {
        _id: String(d._id),
        email: d.email,
        consent: d.consent,
        createdAt: row.createdAt,
      };
    });
  }

  async updateFooter(dto: UpdateSiteFooterDto): Promise<SiteFooterPayload> {
    const defs = defaultFooterPayload();
    const orDef = (v: string, fallback: string) => {
      const t = (v ?? '').trim();
      return t.length ? t : fallback;
    };
    const payload: SiteFooterPayload = {
      brandLine: orDef(dto.brandLine, defs.brandLine),
      shopLinks: dto.shopLinks.map((l) => ({
        label: l.label.trim(),
        href: l.href.trim(),
      })),
      socialHeading: orDef(dto.socialHeading, defs.socialHeading),
      socialLinks: dto.socialLinks.map((l) => ({
        label: l.label.trim(),
        href: l.href.trim(),
      })),
      infoHeading: orDef(dto.infoHeading, defs.infoHeading),
      infoLinks: dto.infoLinks.map((l) => ({
        label: l.label.trim(),
        href: l.href.trim(),
      })),
      contactHeading: orDef(dto.contactHeading, defs.contactHeading),
      phone: orDef(dto.phone, defs.phone),
      email: orDef(dto.email, defs.email),
      accountHeading: orDef(dto.accountHeading, defs.accountHeading),
      accountLinks: dto.accountLinks.map((l) => ({
        label: l.label.trim(),
        href: l.href.trim(),
      })),
      boutiques: dto.boutiques.map((b) => {
        const address = (b.address ?? '').trim();
        const maps = normalizeBoutiqueMapFields(
          b.mapEmbedUrl,
          b.directionsUrl,
          address || undefined,
        );
        return {
          id: b.id?.trim() || randomUUID(),
          name: b.name.trim(),
          imageUrl: (b.imageUrl ?? '').trim(),
          address,
          hours: (b.hours ?? '').trim(),
          mapEmbedUrl: maps.mapEmbedUrl,
          directionsUrl: maps.directionsUrl,
        };
      }),
      newsletterTitle: orDef(dto.newsletterTitle, defs.newsletterTitle),
      newsletterConsentText: orDef(
        dto.newsletterConsentText,
        defs.newsletterConsentText,
      ),
      legalCgvHtml: orDef(dto.legalCgvHtml, defs.legalCgvHtml),
      legalPrivacyHtml: orDef(dto.legalPrivacyHtml, defs.legalPrivacyHtml),
      legalLivraisonHtml: orDef(
        dto.legalLivraisonHtml,
        defs.legalLivraisonHtml,
      ),
    };
    await this.footerModel
      .findOneAndUpdate(
        { key: FOOTER_KEY },
        { $set: { payload } },
        { upsert: true, new: true },
      )
      .exec();
    return payload;
  }

  async listNotificationsForUser(userId: string, role: string) {
    if (role === 'ADMIN') return [];
    const user = await this.users.findById(userId);
    const readSet = new Set(user?.readNotificationIds ?? []);
    const userSegments = await this.userNotificationSegments(userId);
    const [docs, orderUpdates] = await Promise.all([
      this.notifModel.find().sort({ createdAt: -1 }).limit(50).lean().exec(),
      this.orders.orderNotificationsForUser(userId),
    ]);
    const globalRows = docs
      .map((d) => {
        const row = d as typeof d & { createdAt?: Date };
        const targetType =
          d.targetType === 'segment'
            ? 'segment'
            : d.targetType === 'single'
              ? 'single'
              : 'all';
        const isSegment = (
          value: unknown,
        ): value is ClientNotificationSegment =>
          typeof value === 'string' &&
          CLIENT_NOTIFICATION_SEGMENTS.some((seg) => seg === value);
        const targetSegments = Array.isArray(d.targetSegments)
          ? d.targetSegments.filter(isSegment)
          : [];
        if (
          targetType === 'segment' &&
          targetSegments.length > 0 &&
          !targetSegments.some((s) => userSegments.has(s))
        ) {
          return null;
        }
        if (targetType === 'single') {
          const em = String((d as { targetEmail?: string }).targetEmail ?? '')
            .trim()
            .toLowerCase();
          if (!em || em !== (user?.email ?? '').trim().toLowerCase()) {
            return null;
          }
        }
        const id = String(d._id);
        return {
          _id: id,
          title: d.title,
          body: d.body,
          read: readSet.has(id),
          createdAt: row.createdAt,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
    const orderRows = orderUpdates.map((row) => ({
      _id: row._id,
      title: row.title,
      body: row.body,
      read: readSet.has(row._id),
      createdAt: row.createdAt,
    }));
    return [...globalRows, ...orderRows]
      .sort((a, b) => {
        const ta = new Date(a.createdAt ?? 0).getTime();
        const tb = new Date(b.createdAt ?? 0).getTime();
        return tb - ta;
      })
      .slice(0, 80);
  }

  async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<{ ok: true }> {
    await this.users.markNotificationRead(userId, notificationId);
    return { ok: true };
  }

  async createNotification(
    title: string,
    body: string,
    target?: {
      targetType?: 'all' | 'segment' | 'single';
      targetSegments?: ClientNotificationSegment[];
      targetEmail?: string;
    },
  ) {
    const raw = target?.targetType;
    const targetType =
      raw === 'segment' ? 'segment' : raw === 'single' ? 'single' : 'all';
    const targetSegments = Array.isArray(target?.targetSegments)
      ? target.targetSegments.filter((s) =>
          CLIENT_NOTIFICATION_SEGMENTS.includes(s),
        )
      : [];
    const targetEmail =
      targetType === 'single'
        ? target?.targetEmail?.trim().toLowerCase()
        : undefined;
    if (targetType === 'single' && !targetEmail?.includes('@')) {
      throw new BadRequestException(
        'Adresse e-mail invalide pour une notification ciblée.',
      );
    }
    const doc = await this.notifModel.create({
      title: title.trim(),
      body: body.trim(),
      targetType,
      targetSegments: targetType === 'segment' ? targetSegments : [],
      ...(targetType === 'single' && targetEmail ? { targetEmail } : {}),
    });
    const safeTitle = title.trim();
    const safeBody = body.trim();
    if (targetType === 'all') {
      const emails = await this.users.listClientEmails();
      void this.mail
        .sendNotificationToClients(emails, safeTitle, safeBody)
        .catch((e: unknown) =>
          this.logger.warn(`E-mails notification : ${String(e)}`),
        );
    } else if (targetType === 'single' && targetEmail) {
      void this.mail
        .sendNotificationToClients([targetEmail], safeTitle, safeBody)
        .catch((e: unknown) =>
          this.logger.warn(`E-mail notification ciblée : ${String(e)}`),
        );
    }
    return doc;
  }

  private async userNotificationSegments(
    userId: string,
  ): Promise<Set<ClientNotificationSegment>> {
    const [wishCount, orderFlags] = await Promise.all([
      this.wishlist.countForUser(userId),
      this.orders.userBehaviorFlags(userId),
    ]);
    const out = new Set<ClientNotificationSegment>();
    if (orderFlags.hasRecentAbandonedCart) out.add('abandoned_cart');
    if (wishCount > 0) out.add('wishlist_fan');
    if (orderFlags.totalPaidTnd >= 500) out.add('vip_buyer');
    return out;
  }
}
