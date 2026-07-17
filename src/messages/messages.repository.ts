import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

import { PrismaService } from '../prisma/prisma.service';

import type { Prisma } from '../../generated/prisma/client';

type Client = Prisma.TransactionClient | PrismaService;

@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(conversationId: string, take = 50, cursor?: string) {
    return this.prisma.messages.findMany({
      where: { conversation_id: conversationId },
      orderBy: { created_at: 'desc' },
      take,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        message_attachments: true,
      },
    });
  }

  create(conversationId: string, role: string, content: string, client: Client = this.prisma) {
    return client.messages.create({
      data: { id: uuidv4(), conversation_id: conversationId, role, content },
    });
  }
}
