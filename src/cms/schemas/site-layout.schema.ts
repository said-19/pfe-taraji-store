import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** Sous-rayon du menu (éditable admin). */
export type SiteLayoutNavSub = {
  id: string;
  label: string;
  visible: boolean;
  /** Clé sous-catégorie catalogue (ex. tenues_domiciles). */
  subKey?: string;
  /** Lien personnalisé (prioritaire sur mainKey+subKey). */
  customHref?: string;
  /** Slug collection Mongo (`/collection/{slug}`) — prioritaire si renseigné (sauf lien perso). */
  collectionSlug?: string;
};

/** Catégorie du menu (éditable admin). */
export type SiteLayoutNavCategory = {
  id: string;
  label: string;
  visible: boolean;
  /** Clé catégorie principale catalogue (ex. tenues_de_match). */
  mainKey?: string;
  /** Lien direct pour toute la ligne (ex. lien externe), sinon dérivé de mainKey / sous-rayons. */
  customHref?: string;
  /** Slug collection (`/collection/{slug}`) — prioritaire si renseigné (sauf lien perso). */
  collectionSlug?: string;
  subcategories: SiteLayoutNavSub[];
};

/** Destination du bouton sur une bannière d’accueil. */
export type HomeHeroLinkTarget =
  | 'nouveautes'
  | 'bestsellers'
  | 'catalogue'
  | 'collection'
  | 'promo'
  | 'featured'
  | 'catalog_main'
  | 'catalog_sub'
  | 'flocage';

/** Diapositive hero accueil (image + texte + CTA), style vitrine type FC Barcelona. */
export type HomeHeroSlide = {
  id: string;
  imageUrl: string;
  /** Surtitre (ex. « Nouvelle collection »). */
  kicker?: string;
  title: string;
  buttonLabel: string;
  linkTarget: HomeHeroLinkTarget;
  /** Obligatoire si linkTarget === collection */
  collectionSlug?: string;
  /** Rayons catalogue (`?main=` / `?sub=`) si linkTarget catalog_main ou catalog_sub. */
  catalogMainKey?: string;
  catalogSubKey?: string;
  /** Si false, la bannière n’apparaît pas sur le site public (reste visible en admin). */
  visible?: boolean;
};

/** Images latérales des pages connexion / inscription (pilotées admin). */
export type AuthVitrineImages = {
  login?: string;
  register?: string;
  forgotPassword?: string;
  resetPassword?: string;
};

export type SiteLayoutPayload = {
  homeGalleryImages: string[];
  /** Carrousel « Ambiance stade & supporters » (bandeau horizontal sous les nouveautés). */
  homeAmbianceGalleryImages: string[];
  /** Position de la section collections sur l’accueil (pilotée dans admin). */
  homeCollectionsPlacement?:
    | 'after_gallery'
    | 'after_hero'
    | 'after_sections'
    | 'before_testimonials';
  headerMessage: string;
  headerMessages: string[];
  /** SKU affichés sur l’accueil — section « Sélection officielle » (ordre conservé). */
  homeFeaturedSkus: string[];
  /** Objectif panier (piloté admin) : seuil + récompense. */
  cartGoalEnabled?: boolean;
  cartGoalType?: 'free_shipping' | 'discount';
  cartGoalTargetTnd?: number;
  cartGoalRewardValue?: number;
  cartGoalRewardLabel?: string;
  /** Titre affiché sur la page panier client. */
  cartTitle?: string;
  /**
   * Codes promo (gérés admin Commandes). `discountTnd` OU `discountPercent` (0–100).
   * Code stocké en majuscules côté serveur.
   */
  promoCodes?: Array<{
    code: string;
    discountTnd?: number;
    discountPercent?: number;
    active?: boolean;
    targetSkus?: string[];
    targetMainCategories?: string[];
    targetSubCategories?: string[];
    targetCollections?: string[];
  }>;
  /** Bannières par zone d’accueil (remplacent le bloc du même thème côté site). */
  homeHeroSlides: HomeHeroSlide[];
  /**
   * Ordre des blocs visibles sur l’accueil : `carousel`, `match_event`, `hero:{slideId}`.
   * Piloté dans admin Accueil & menu (et position événement match à la création).
   */
  homeBlockOrder?: string[];
  navCategories: SiteLayoutNavCategory[];
  authVitrineImages?: AuthVitrineImages;
};

@Schema({ collection: 'site_layout', timestamps: true })
export class SiteLayout {
  @Prop({ required: true, unique: true, default: 'default' })
  key: string;

  @Prop({ type: Object, required: true })
  payload: SiteLayoutPayload;
}

export type SiteLayoutDocument = HydratedDocument<SiteLayout>;
export const SiteLayoutSchema = SchemaFactory.createForClass(SiteLayout);
