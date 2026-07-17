import { Module } from '@nestjs/common';

import { AiOrchestratorService } from './ai.orchestrator.service';
import { AiServiceProvider } from './providers/ai-service.provider';
import { MessagesModule } from '../messages/messages.module';
import { ConversationsModule } from '../conversations/conversations.module';

@Module({
  imports: [MessagesModule, ConversationsModule],
  providers: [
    AiOrchestratorService,
    {
      provide: 'AI_PROVIDER',
      useClass: AiServiceProvider,
    },
    {
      provide: AiServiceProvider,
      useExisting: 'AI_PROVIDER',
    },
  ],
  exports: [AiOrchestratorService],
})
export class AiModule {}
