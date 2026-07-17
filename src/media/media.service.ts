import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'fs/promises';
import * as path from 'path';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';

export type UploadedImageFile = {
  buffer: Buffer;
  mimetype: string;
  size?: number;
  originalname?: string;
};

type SavedImage = {
  path: string;
  absPath: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
};

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'chat', 'images');

@Injectable()
export class MediaService {
  async saveImage(userId: string, conversationId: string, file: UploadedImageFile): Promise<SavedImage> {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_MIME.has(mime)) {
      throw new BadRequestException('Unsupported file type');
    }

    const size = file.size ?? file.buffer?.length ?? 0;
    if (!size || size > MAX_SIZE_BYTES) {
      throw new BadRequestException('File too large (max 10MB)');
    }

    const dir = path.join(STORAGE_ROOT, userId, conversationId);
    await mkdir(dir, { recursive: true });

    const fileId = uuidv4();
    const filename = `${fileId}.webp`;
    const absPath = path.join(dir, filename);

    const webpBuffer = await sharp(file.buffer)
      .rotate()
      .webp({ quality: 90 })
      .toBuffer();

    const meta = await sharp(webpBuffer).metadata();

    await writeFile(absPath, webpBuffer);

    return {
      path: path.join('/storage/chat/images', userId, conversationId, filename).replace(/\\/g, '/'),
      absPath,
      mimeType: 'image/webp',
      sizeBytes: webpBuffer.byteLength,
      width: meta.width ?? null,
      height: meta.height ?? null,
    };
  }

  async safeDelete(absPath: string) {
    if (!absPath) return;
    try {
      await unlink(absPath);
    } catch (err: any) {
      if (err?.code !== 'ENOENT') {
        throw err;
      }
    }
  }
}
