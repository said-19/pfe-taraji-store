import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { isAxiosError } from 'axios';

type CreatedProductPayload = {
  sku?: string;
  title?: string;
  pathSlug?: string;
  description?: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  visible?: boolean;
};

@Injectable()
export class N8nWebhookService {
  private readonly logger = new Logger(N8nWebhookService.name);

  constructor(private readonly config: ConfigService) {}

  /** Envoie le produit créé à n8n (fire-and-forget, n’interrompt pas l’admin). */
  notifyProductCreated(product: unknown): void {
    const webhookUrl = this.config
      .get<string>('N8N_PRODUCT_WEBHOOK_URL')
      ?.trim();
    if (!webhookUrl) {
      this.logger.debug(
        'N8N_PRODUCT_WEBHOOK_URL non configuré — webhook ignoré.',
      );
      return;
    }

    const p = product as CreatedProductPayload;
    if (p.visible === false) {
      this.logger.debug(
        `Produit ${p.sku ?? '?'} non visible — webhook n8n ignoré.`,
      );
      return;
    }

    const siteBase = (
      this.config.get<string>('PUBLIC_SITE_URL') ||
      this.config.get<string>('FRONTEND_URL') ||
      'http://localhost:3000'
    ).replace(/\/$/, '');

    const pathSlug = String(p.pathSlug ?? '').trim();
    const productUrl = pathSlug
      ? `${siteBase}/p/${encodeURIComponent(pathSlug)}`
      : '';

    const imageAbsoluteUrl = this.toAbsoluteAssetUrl(p.imageUrl, siteBase);
    const secret = this.config.get<string>('N8N_WEBHOOK_SECRET')?.trim();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (secret) {
      headers['X-Webhook-Secret'] = secret;
    }

    void axios
      .post(
        webhookUrl,
        {
          event: 'product.created',
          createdAt: new Date().toISOString(),
          product,
          productUrl,
          imageAbsoluteUrl,
        },
        { headers, timeout: 10_000 },
      )
      .then(() => {
        this.logger.log(
          `Webhook n8n envoyé pour le produit ${p.sku ?? '(sans SKU)'}.`,
        );
      })
      .catch((err: unknown) => {
        this.logWebhookError(err, webhookUrl);
      });
  }

  private logWebhookError(err: unknown, webhookUrl: string): void {
    if (isAxiosError(err)) {
      const status = err.response?.status;
      const msg = err.message;
      this.logger.warn(
        `[n8n webhook] Échec envoi (${status ?? 'réseau'}) : ${msg} → ${webhookUrl}`,
      );
      if (status === 404) {
        this.logger.warn(
          '[n8n webhook] 404 : vérifiez que le workflow n8n est ACTIF et que ' +
            'N8N_PRODUCT_WEBHOOK_URL utilise /webhook/ (pas /webhook-test/) ' +
            'avec le Path exact affiché dans le nœud Webhook n8n.',
        );
      }
      if (status === 401 || status === 403) {
        this.logger.warn(
          '[n8n webhook] Auth refusée : vérifiez N8N_WEBHOOK_SECRET = header X-Webhook-Secret dans n8n.',
        );
      }
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    this.logger.warn(`[n8n webhook] Échec envoi : ${msg}`);
  }

  private toAbsoluteAssetUrl(
    path: string | undefined,
    siteBase: string,
  ): string {
    const raw = String(path ?? '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    const rel = raw.startsWith('/') ? raw : `/${raw}`;
    return `${siteBase}${rel}`;
  }
}
