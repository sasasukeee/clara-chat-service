import { Module } from '@nestjs/common';

import { AiModule } from '../ai/ai.module';
import { ConfigModule } from '../config/config.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { RedisModule } from '../redis/redis.module';
import { ChatGateway } from './chat.gateway';
import { ChatGatewayService } from './chat.gateway.service';

@Module({
  imports: [ConfigModule, ConversationsModule, AiModule, RedisModule],
  providers: [ChatGateway, ChatGatewayService],
})
export class ChatGatewayModule {}
