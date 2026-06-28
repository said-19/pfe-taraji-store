import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { SubmitCartAbandonmentDto } from './dto/submit-cart-abandonment.dto';
import {
  CART_ABANDON_REASON_IDS,
  CartAbandonmentFeedback,
  CartAbandonmentFeedbackDocument,
} from './schemas/cart-abandonment.schema';

@Injectable()
export class CartAbandonmentService {
  constructor(
    @InjectModel(CartAbandonmentFeedback.name)
    private readonly model: Model<CartAbandonmentFeedbackDocument>,
    private readonly mail: MailService,
  ) {}

  private allowedReasons = new Set<string>(CART_ABANDON_REASON_IDS);

  async submit(
    userId: string | undefined,
    email: string,
    dto: SubmitCartAbandonmentDto,
  ) {
    const normalizedEmail = (email || dto.email || '').trim().toLowerCase();
    const normalizedPhone = String(dto.phone ?? '').trim();
    if (!normalizedEmail) {
      throw new BadRequestException('Adresse e-mail requise.');
    }
    const titles = (dto.itemTitles ?? [])
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 15);
    const subtotal =
      typeof dto.subtotalTnd === 'number' && Number.isFinite(dto.subtotalTnd)
        ? dto.subtotalTnd
        : 0;
    const reasons = dto.reasons
      .map((r) => String(r).trim())
      .filter((r) => this.allowedReasons.has(r));
    if (reasons.length === 0) {
      throw new BadRequestException('Sélectionnez au moins une raison valide.');
    }
    if (reasons.includes('other') && !dto.otherText?.trim()) {
      throw new BadRequestException(
        'Précisez votre message si vous choisissez « Autre ».',
      );
    }
    const doc = await this.model.create({
      ...(userId && Types.ObjectId.isValid(userId)
        ? { userId: new Types.ObjectId(userId) }
        : {}),
      email: normalizedEmail,
      phone: normalizedPhone || undefined,
      reasons,
      otherText: dto.otherText?.trim() || undefined,
      step: dto.step ?? 'checkout',
      subtotalTnd: subtotal,
      lineCount: titles.length,
      itemTitles: titles,
    });
    return { id: String(doc._id) };
  }

  async listForAdmin(limit = 40) {
    const rows = await this.model
      .find()
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Math.max(1, limit)))
      .lean()
      .exec();
    return rows.map((r) => {
      const doc = r as typeof r & { createdAt?: Date };
      return {
        id: String(r._id),
        email: r.email,
        phone: r.phone,
        reasons: r.reasons ?? [],
        otherText: r.otherText,
        step: r.step,
        subtotalTnd: r.subtotalTnd,
        lineCount: r.lineCount,
        itemTitles: r.itemTitles ?? [],
        createdAt: doc.createdAt,
      };
    });
  }

  async sendRecoveryEmail(
    id: string,
    subject: string,
    message: string,
  ): Promise<{ ok: true }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException();
    }
    const doc = await this.model.findById(id).lean().exec();
    if (!doc) throw new NotFoundException();
    const to = doc.email;
    await this.mail.sendCartAbandonmentRecovery(
      to,
      subject.trim(),
      message.trim(),
    );
    return { ok: true };
  }
}
