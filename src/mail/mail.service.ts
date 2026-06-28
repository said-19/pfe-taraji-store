import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

/** Style CTA aligné sur les boutons boutique (dégradé or, texte foncé, coins arrondis). */
const EMAIL_CTA_BUTTON_STYLE =
  'display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#d4af37 0%,#c9a227 50%,#b8943f 100%);color:#111827;text-decoration:none;border-radius:16px;font-weight:800;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;border:1px solid rgba(0,0,0,0.1);box-shadow:0 2px 10px rgba(0,0,0,0.12);';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly config: ConfigService) {
    const port = this.config.get<number>('SMTP_PORT', 587);
    const secure = this.config.get<string>('SMTP_SECURE') === 'true';
    this.transporter = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port,
      secure,
      auth: {
        user: this.config.get<string>('SMTP_USER'),
        pass: this.config.get<string>('SMTP_PASS'),
      },
    });
  }

  async sendVerificationEmail(to: string, verifyUrl: string): Promise<void> {
    const from = this.config.get<string>('SMTP_FROM', 'Taraji Store');
    await this.transporter.sendMail({
      from,
      to,
      subject: 'Taraji Store — Confirmez votre adresse e-mail',
      text: `Bienvenue sur Taraji Store.\n\nConfirmez votre compte en ouvrant ce lien :\n${verifyUrl}\n\n— L’équipe Taraji Store`,
      html: `
        <p>Bienvenue sur <strong>Taraji Store</strong>.</p>
        <p>Confirmez votre compte en cliquant sur le bouton ci-dessous :</p>
        <p><a href="${verifyUrl}" style="${EMAIL_CTA_BUTTON_STYLE}">Confirmer mon e-mail</a></p>
        <p style="color:#666;font-size:14px;">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br/><a href="${verifyUrl}">${verifyUrl}</a></p>
        <p>— L’équipe Taraji Store</p>
      `,
    });
    this.logger.log(`Verification email sent to ${to}`);
  }

  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
    const from = this.config.get<string>('SMTP_FROM', 'Taraji Store');
    await this.transporter.sendMail({
      from,
      to,
      subject: 'Taraji Store — Réinitialisation du mot de passe',
      text: `Vous avez demandé une réinitialisation de mot de passe sur Taraji Store.\n\nUtilisez le bouton « Choisir un nouveau mot de passe » dans cet e-mail pour continuer.\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.\n\n— L’équipe Taraji Store`,
      html: `
        <p>Vous avez demandé une réinitialisation de mot de passe sur <strong>Taraji Store</strong>.</p>
        <p><a href="${resetUrl}" style="${EMAIL_CTA_BUTTON_STYLE}">Choisir un nouveau mot de passe</a></p>
        <p style="color:#666;font-size:14px;">Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p>
        <p>— L’équipe Taraji Store</p>
      `,
    });
    this.logger.log(`Password reset email sent to ${to}`);
  }

  /** Récapitulatif commande (ne bloque pas si SMTP indisponible). */
  async sendOrderMail(
    to: string | undefined,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    if (!to?.includes('@')) {
      this.logger.warn('E-mail commande ignoré : destinataire invalide.');
      return;
    }
    const smtpUser = this.config.get<string>('SMTP_USER');
    if (!smtpUser) {
      this.logger.warn('E-mail commande ignoré : SMTP_USER non configuré.');
      return;
    }
    const from = this.config.get<string>('SMTP_FROM', 'Taraji Store');
    try {
      await this.transporter.sendMail({ from, to, subject, text, html });
      this.logger.log(`E-mail commande envoyé à ${to}`);
    } catch (e) {
      this.logger.error(`Échec envoi e-mail commande : ${String(e)}`);
    }
  }

  orderLinesText(
    items: {
      title: string;
      qty: number;
      unitPrice: number;
      size?: string;
      color?: string;
      flocageName?: string;
      flocageNumber?: string;
      flocageMode?: string;
      flocageFeeTnd?: number;
    }[],
  ): string {
    return items
      .map((l) => {
        const floc =
          l.flocageName && l.flocageNumber
            ? ` — flocage ${l.flocageName} n°${l.flocageNumber} (${l.flocageMode === 'player' ? 'joueur' : 'perso'})${l.flocageFeeTnd != null ? ` +${l.flocageFeeTnd} TND/u` : ''}`
            : '';
        return (
          `– ${l.title} x${l.qty} @ ${l.unitPrice} TND` +
          (l.size ? ` (taille ${l.size})` : '') +
          (l.color ? ` — ${l.color}` : '') +
          floc
        );
      })
      .join('\n');
  }

  async sendNotificationToClients(
    emails: string[],
    title: string,
    body: string,
  ): Promise<void> {
    const smtpUser = this.config.get<string>('SMTP_USER');
    if (!smtpUser) {
      this.logger.warn('Notifications e-mail ignorées : SMTP non configuré.');
      return;
    }
    const from = this.config.get<string>('SMTP_FROM', 'Taraji Store');
    const safeTitle = title.trim();
    const safeBody = body.trim();
    const frontend = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:3000')
      .split(',')[0]
      .trim();
    const shopUrl = frontend.replace(/\/$/, '');
    const html = `<p style="font-size:16px;font-weight:bold">${safeTitle}</p><div style="margin-top:12px;white-space:pre-wrap">${safeBody.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div><p style="margin-top:24px"><a href="${shopUrl}" style="${EMAIL_CTA_BUTTON_STYLE}">Accéder à la boutique</a></p><p style="margin-top:16px;color:#666;font-size:12px">— Taraji Store</p>`;
    const text = `${safeTitle}\n\n${safeBody}\n\nBoutique : ${shopUrl}\n\n— Taraji Store`;
    for (const to of emails) {
      if (!to?.includes('@')) continue;
      try {
        await this.transporter.sendMail({
          from,
          to,
          subject: `Taraji Store — ${safeTitle}`,
          text,
          html,
        });
      } catch (e) {
        this.logger.warn(`Notification non envoyée à ${to}: ${String(e)}`);
      }
    }
    this.logger.log(`Notifications envoyées (${emails.length} destinataires).`);
  }

  /** Relance panier / message personnalisé depuis l’admin (échec → exception pour retour HTTP clair). */
  async sendCartAbandonmentRecovery(
    to: string,
    subject: string,
    message: string,
  ): Promise<void> {
    if (!to?.includes('@')) {
      throw new ServiceUnavailableException(
        'Adresse e-mail du client invalide.',
      );
    }
    const smtpUser = this.config.get<string>('SMTP_USER');
    if (!smtpUser) {
      throw new ServiceUnavailableException(
        'Envoi d’e-mail impossible : SMTP non configuré sur le serveur.',
      );
    }
    const from = this.config.get<string>('SMTP_FROM', 'Taraji Store');
    const frontend = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:3000')
      .split(',')[0]
      .trim();
    const panierUrl = `${frontend.replace(/\/$/, '')}/panier`;
    const esc = message
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = `<p style="font-family:sans-serif;font-size:15px;line-height:1.5;white-space:pre-wrap">${esc}</p><p style="margin-top:24px"><a href="${panierUrl}" style="${EMAIL_CTA_BUTTON_STYLE}">Reprendre mon panier</a></p><p style="margin-top:20px;color:#666;font-size:12px">— Taraji Store</p>`;
    const text = `${message}\n\nReprendre votre panier : ${panierUrl}\n\n— Taraji Store`;
    try {
      await this.transporter.sendMail({
        from,
        to,
        subject: subject.trim() || 'Taraji Store — votre panier',
        text,
        html,
      });
      this.logger.log(`Relance panier / message client envoyé à ${to}`);
    } catch (e) {
      this.logger.error(`Échec envoi relance panier : ${String(e)}`);
      throw new ServiceUnavailableException(
        'Le serveur de messagerie a refusé ou n’a pas pu envoyer l’e-mail.',
      );
    }
  }

  orderLinesHtml(
    items: {
      title: string;
      qty: number;
      unitPrice: number;
      size?: string;
      color?: string;
      flocageName?: string;
      flocageNumber?: string;
      flocageMode?: string;
      flocageFeeTnd?: number;
    }[],
  ): string {
    return items
      .map((l) => {
        const floc =
          l.flocageName && l.flocageNumber
            ? `<br/><small>Flocage : <strong>${l.flocageName}</strong> n°${l.flocageNumber}${l.flocageFeeTnd != null ? ` (+${l.flocageFeeTnd} TND/u)` : ''}</small>`
            : '';
        return `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${l.title}${l.size ? ` <small>(taille ${l.size})</small>` : ''}${l.color ? ` <small>— ${l.color}</small>` : ''}${floc}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:center">${l.qty}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${l.unitPrice.toFixed(2)} TND</td></tr>`;
      })
      .join('');
  }
}
