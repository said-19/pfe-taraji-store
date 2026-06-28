import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

const MIME = /^image\/(jpeg|png|webp|gif)$/;

function ensureDir(
  sub: 'collections' | 'boutiques' | 'home' | 'product-images' | 'match-events',
): string {
  const dir =
    sub === 'product-images'
      ? join(process.cwd(), 'assets', 'product-images')
      : join(process.cwd(), 'assets', 'uploads', sub);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function uploadOptions(
  sub: 'collections' | 'boutiques' | 'home' | 'product-images' | 'match-events',
) {
  return {
    storage: diskStorage({
      destination: (
        _req: unknown,
        _file: Express.Multer.File,
        cb: (e: Error | null, p: string) => void,
      ) => {
        cb(null, ensureDir(sub));
      },
      filename: (
        _req: unknown,
        file: Express.Multer.File,
        cb: (e: Error | null, n: string) => void,
      ) => {
        const ext = extname(file.originalname).toLowerCase();
        const safe = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)
          ? ext
          : '.jpg';
        cb(null, `${randomUUID()}${safe}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (
      _req: unknown,
      file: Express.Multer.File,
      cb: (e: Error | null, ok: boolean) => void,
    ) => {
      if (!MIME.test(file.mimetype)) {
        cb(
          new BadRequestException(
            'Image requise : JPEG, PNG, WebP ou GIF (max. 5 Mo).',
          ),
          false,
        );
        return;
      }
      cb(null, true);
    },
  };
}

@Controller('admin/upload')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminUploadController {
  @Post('image/collections')
  @UseInterceptors(FileInterceptor('file', uploadOptions('collections')))
  uploadCollections(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    return { url: `/assets/uploads/collections/${file.filename}` };
  }

  @Post('image/boutiques')
  @UseInterceptors(FileInterceptor('file', uploadOptions('boutiques')))
  uploadBoutiques(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    return { url: `/assets/uploads/boutiques/${file.filename}` };
  }

  @Post('image/home')
  @UseInterceptors(FileInterceptor('file', uploadOptions('home')))
  uploadHome(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    return { url: `/assets/uploads/home/${file.filename}` };
  }

  @Post('image/product-images')
  @UseInterceptors(FileInterceptor('file', uploadOptions('product-images')))
  uploadProductImages(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    return { url: `/assets/product-images/${file.filename}` };
  }

  @Post('image/match-events')
  @UseInterceptors(FileInterceptor('file', uploadOptions('match-events')))
  uploadMatchEvents(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu.');
    }
    return { url: `/assets/uploads/match-events/${file.filename}` };
  }
}
