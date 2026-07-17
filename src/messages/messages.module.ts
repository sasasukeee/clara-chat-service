import { Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { GatewayTrustGuard } from '../common/guards/gateway-trust.guard';
import { MessagesController } from './messages.controller';
import { MessagesRepository } from './messages.repository';
import { MessagesService } from './messages.service';
import { MediaModule } from '../media/media.module';
import { AttachmentsModule } from '../attachments/attachments.module';

@Module({
  imports: [ConfigModule, ConversationsModule, MediaModule, AttachmentsModule],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesRepository, GatewayTrustGuard],
  exports: [MessagesRepository, MessagesService],
})
export class MessagesModule {}
