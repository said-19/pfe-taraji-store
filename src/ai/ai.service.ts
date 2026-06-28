import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>('AI_SERVICE_URL') ?? 'http://127.0.0.1:5001'
    ).replace(/\/$/, '');
  }

  private async proxy<T>(
    path: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as T & {
        error?: string;
      };
      if (!res.ok) {
        const msg =
          typeof data === 'object' && data && 'error' in data
            ? String((data as { error?: string }).error)
            : res.statusText;
        throw new ServiceUnavailableException(
          msg || `Microservice IA indisponible (${res.status})`,
        );
      }
      return data;
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error(`IA proxy ${path} failed: ${err}`);
      throw new ServiceUnavailableException(
        'Microservice IA injoignable. Démarrez le service Flask (dossier flask/).',
      );
    }
  }

  /** Injecte userId / email JWT dans le corps Flask (sans écraser les champs client). */
  withSession(
    body: Record<string, unknown>,
    user?: { userId: string; email: string } | null,
  ): Record<string, unknown> {
    if (!user) return body;
    const out = { ...body };
    if (!out.userId && !out.user_id) {
      out.userId = user.userId;
      out.user_id = user.userId;
    }
    if (!out.email && user.email) {
      out.email = user.email;
    }
    return out;
  }

  chat(body: Record<string, unknown>) {
    return this.proxy('/chat', body);
  }

  recommend(body: Record<string, unknown>) {
    return this.proxy('/recommend', body);
  }

  search(body: Record<string, unknown>) {
    return this.proxy('/search', body);
  }

  trackOrder(body: Record<string, unknown>) {
    return this.proxy('/order/track', body);
  }

  marketingCampaign(body: Record<string, unknown>) {
    return this.proxy('/marketing/campaign', body);
  }

  promotions() {
    return this.proxyGet('/promotions');
  }

  reindex(body: Record<string, unknown> = { force: true }) {
    return this.proxy('/reindex', body);
  }

  private async proxyGet<T>(path: string): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      const data = (await res.json().catch(() => ({}))) as T;
      if (!res.ok) {
        throw new ServiceUnavailableException(
          `Microservice IA indisponible (${res.status})`,
        );
      }
      return data;
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error(`IA proxy GET ${path} failed: ${err}`);
      throw new ServiceUnavailableException(
        'Microservice IA injoignable. Démarrez le service Flask (dossier flask/).',
      );
    }
  }

  async health() {
    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        headers: { Accept: 'application/json' },
      });
      return res.json();
    } catch {
      return { status: 'error', service: 'taraji-ia' };
    }
  }
}
