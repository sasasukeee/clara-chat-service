import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { Socket } from 'socket.io';

import { ConversationsService } from '../conversations/conversations.service';
import { AiOrchestratorService } from '../ai/ai.orchestrator.service';
import { RateLimitService } from '../redis/rate-limit.service';

@Injectable()
export class ChatGatewayService {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly ai: AiOrchestratorService,
    private readonly rateLimit: RateLimitService,
  ) {}

  attachContext(client: Socket) {
    const userId = client.handshake.headers['x-user-id'];
    if (typeof userId !== 'string' || userId.trim().length === 0) {
      client.disconnect(true);
      return;
    }
    (client.data as any).userId = userId;
  }

  detachContext(client: Socket) {
    for (const room of client.rooms) {
      if (room !== client.id) client.leave(room);
    }
  }

  async joinConversation(client: Socket, conversationId: string) {
    const userId = (client.data as any).userId;
    if (!userId) throw new UnauthorizedException();
    await this.conversations.get(userId, conversationId);
    client.join(conversationId);
  }

  async handleUserMessage(client: Socket, conversationId: string, content: string) {
    const userId = (client.data as any).userId;
    if (!userId) throw new UnauthorizedException();
    await this.rateLimit.consume(userId, 'ws');
    await this.conversations.get(userId, conversationId);
    await this.ai.generateAndStream({
      userId,
      conversationId,
      userMessage: content,
      socket: client,
    });
  }
}
