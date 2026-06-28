import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FooterLink = { label: string; href: string };

export type BoutiqueLocation = {
  /** Identifiant stable pour l’URL /nos-boutiques/[id] */
  id?: string;
  name: string;
  imageUrl: string;
  address: string;
  hours: string;
  /** URL iframe Google Maps (embed) */
  mapEmbedUrl?: string;
  /** Lien « Obtenir l’itinéraire » */
  directionsUrl?: string;
};

/** Contenu éditable du pied de page (une ligne Mongo). */
export type SiteFooterPayload = {
  brandLine: string;
  shopLinks: FooterLink[];
  socialHeading: string;
  socialLinks: FooterLink[];
  infoHeading: string;
  infoLinks: FooterLink[];
  contactHeading: string;
  phone: string;
  email: string;
  accountHeading: string;
  accountLinks: FooterLink[];
  /** Points de vente (page Nos boutiques). */
  boutiques: BoutiqueLocation[];
  /** Titre bloc newsletter (éditable admin). */
  newsletterTitle: string;
  /** Texte légal / consentement (éditable admin), lignes séparées par \n. */
  newsletterConsentText: string;
  /** Contenus HTML éditables (pages légales publiques). */
  legalCgvHtml: string;
  legalPrivacyHtml: string;
  legalLivraisonHtml: string;
};

@Schema({ collection: 'site_footer', timestamps: true })
export class SiteFooter {
  @Prop({ required: true, unique: true, default: 'default' })
  key: string;

  @Prop({ type: Object, required: true })
  payload: SiteFooterPayload;
}

export type SiteFooterDocument = HydratedDocument<SiteFooter>;
export const SiteFooterSchema = SchemaFactory.createForClass(SiteFooter);
