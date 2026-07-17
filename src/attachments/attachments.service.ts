import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma/client';
import { AttachmentsRepository } from './attachments.repository';

type Client = Prisma.TransactionClient;

@Injectable()
export class AttachmentsService {
  constructor(private readonly repo: AttachmentsRepository) {}

  createImageAttachment(
    data: {
      messageId: string;
      conversationId: string;
      path: string;
      mimeType: string;
      sizeBytes: number;
      width?: number | null;
      height?: number | null;
    },
    client?: Client,
  ) {
    return this.repo.createImageAttachment(data, client);
  }

  findById(id: string, conversationId: string, messageId: string) {
    return this.repo.findById(id, conversationId, messageId);
  }
}
