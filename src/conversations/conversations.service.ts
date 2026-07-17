import { Injectable, NotFoundException } from '@nestjs/common';

import { ConversationsRepository } from './conversations.repository';
import { CreateConversationDto } from './dto/create-conversation.dto';

@Injectable()
export class ConversationsService {
  constructor(private readonly repo: ConversationsRepository) {}

  async create(userId: string, dto: CreateConversationDto) {
    return this.repo.create(userId, dto.title);
  }

  list(userId: string) {
    return this.repo.list(userId);
  }

  async get(userId: string, id: string) {
    const convo = await this.repo.findById(userId, id);
    if (!convo) throw new NotFoundException('Conversation not found');
    return convo;
  }

  reset(userId: string, id: string) {
    return this.repo.resetConversation(userId, id);
  }
}
