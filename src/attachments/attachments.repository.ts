import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Client = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AttachmentsRepository {
  constructor(private readonly prisma: PrismaService) {}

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
    client: Client = this.prisma,
  ) {
    return client.message_attachments.create({
      data: {
        id: uuidv4(),
        message_id: data.messageId,
        conversation_id: data.conversationId,
        type: 'image',
        path: data.path,
        mime_type: data.mimeType,
        size_bytes: BigInt(data.sizeBytes),
        width: data.width ?? null,
        height: data.height ?? null,
      },
    });
  }

  findById(
    id: string,
    conversationId: string,
    messageId: string,
    client: Client = this.prisma,
  ) {
    return client.message_attachments.findFirst({
      where: { id, conversation_id: conversationId, message_id: messageId },
    });
  }
}
