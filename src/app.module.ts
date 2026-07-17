import { Module } from '@nestjs/common';

import { AiModule } from './ai/ai.module';
import { ChatGatewayModule } from './chat-gateway/chat-gateway.module';
import { ConfigModule } from './config/config.module';
import { ConversationsModule } from './conversations/conversations.module';
import { GatewayTrustGuard } from './common/guards/gateway-trust.guard';
import { HealthModule } from './health/health.module';
import { MessagesModule } from './messages/messages.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    RedisModule,
    ConversationsModule,
    MessagesModule,
    AiModule,
    ChatGatewayModule,
    HealthModule,
  ],
  providers: [GatewayTrustGuard],
})
export class AppModule {}
