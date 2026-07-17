import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

import { PrismaService } from '../prisma/prisma.service';

import type { Prisma } from '../../generated/prisma/client';

type Client = Prisma.TransactionClient | PrismaService;

@Injectable()
export class ConversationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, title?: string) {
    return this.prisma.conversations.create({
      data: { id: uuidv4(), user_id: userId, title },
    });
  }

  list(userId: string, limit = 50) {
    return this.prisma.conversations.findMany({
      where: { user_id: userId },
      orderBy: { last_message_at: 'desc' },
      take: limit,
    });
  }

  findById(userId: string, id: string) {
    return this.prisma.conversations.findFirst({
      where: { id, user_id: userId },
    });
  }

  updateLastMessage(id: string, date: Date, client: Client = this.prisma) {
    return client.conversations.update({
      where: { id },
      data: { last_message_at: date },
    });
  }

  setTitleIfEmpty(id: string, title: string, client: Client = this.prisma) {
    return client.conversations.updateMany({
      where: { id, title: null },
      data: { title },
    });
  }

  resetConversation(userId: string, id: string) {
    return this.prisma.$transaction([
      this.prisma.messages.deleteMany({ where: { conversation_id: id } }),
      this.prisma.conversation_memory.updateMany({
        where: { conversation_id: id },
        data: { summary: null, updated_at: new Date() },
      }),
      this.prisma.conversations.updateMany({
        where: { id, user_id: userId },
        data: { last_message_at: null, title: null },
      }),
    ]);
  }
}
