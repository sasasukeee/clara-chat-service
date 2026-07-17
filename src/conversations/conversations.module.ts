import { Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module';
import { GatewayTrustGuard } from '../common/guards/gateway-trust.guard';
import { ConversationsController } from './conversations.controller';
import { ConversationsRepository } from './conversations.repository';
import { ConversationsService } from './conversations.service';

@Module({
  imports: [ConfigModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, ConversationsRepository, GatewayTrustGuard],
  exports: [ConversationsService, ConversationsRepository, GatewayTrustGuard],
})
export class ConversationsModule {}
