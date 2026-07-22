import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Socket } from 'socket.io';

import type { AiProvider } from './providers/ai-provider.interface';
import { MessagesRepository } from '../messages/messages.repository';
import { MessagesService } from '../messages/messages.service';
import { ConversationsRepository } from '../conversations/conversations.repository';

@Injectable()
export class AiOrchestratorService {
  private readonly logger = new Logger(AiOrchestratorService.name);

  constructor(
    @Inject('AI_PROVIDER') private readonly provider: AiProvider,
    private readonly messagesRepo: MessagesRepository,
    private readonly messagesService: MessagesService,
    private readonly conversationsRepo: ConversationsRepository,
  ) {}

  async generateAndStream(params: {
    userId: string;
    conversationId: string;
    userMessage: string;
    socket: Socket;
  }) {
    const { conversationId, userMessage, socket } = params;
    let fullMessage = '';

    try {
      // Fetch the last 20 messages for context
      const history = await this.messagesRepo.list(conversationId, 20);
      
      // Reverse history to make it chronological
      const messages = history.reverse().map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Ensure the latest userMessage is included if not fetched (e.g. race condition)
      if (messages.length === 0 || messages[messages.length - 1].content !== userMessage) {
        messages.push({ role: 'user', content: userMessage });
      }

      const lastUserMessage = history[0];
      const hasImage = lastUserMessage?.message_attachments && lastUserMessage.message_attachments.length > 0;

      if (hasImage && lastUserMessage.content === userMessage) {
        // The user uploaded an image!
        const attachment = lastUserMessage.message_attachments[0];
        try {
          socket.emit('ai_token', { conversationId, token: 'Görseliniz analiz ediliyor, lütfen bekleyin...\n' });
          
          let fileBuffer: Buffer;
          if (attachment.path.startsWith('http')) {
            const fetchRes = await fetch(attachment.path);
            if (!fetchRes.ok) throw new Error('Failed to fetch image from URL');
            fileBuffer = Buffer.from(await fetchRes.arrayBuffer());
          } else {
            const { readFile } = require('fs/promises');
            const path = require('path');
            const relativePath = attachment.path.replace(/^[/\\]+/, '');
            const absolutePath = path.resolve(process.cwd(), relativePath);
            fileBuffer = await readFile(absolutePath);
          }
          
          const formData = new FormData();
          const blob = new Blob([new Uint8Array(fileBuffer)], { type: attachment.mime_type || 'image/webp' });
          formData.append('file', blob, 'image.webp');

          const response = await fetch('http://127.0.0.1:8000/predict', {
            method: 'POST',
            body: formData as any,
          });

          if (!response.ok) {
            throw new Error(`AI prediction failed: ${response.statusText}`);
          }
          
          const buffer = Buffer.from(await response.arrayBuffer());
          
          await this.messagesService.appendWithAttachment(
            params.userId,
            conversationId,
            { role: 'ai', content: 'İşte görselin polip segmentasyon sonucu:' },
            { buffer, mimetype: 'image/png', originalname: 'mask.png' }
          );
          
          socket.emit('ai_done', { conversationId });
          return;
        } catch (e: any) {
          this.logger.error('Failed to run image prediction', e.stack);
          socket.emit('ai_error', { conversationId, message: 'Görsel işlenirken bir hata oluştu.' });
          return;
        }
      }

      await this.provider.generate({
        systemPrompt: 'Sen tıbbi konularda uzmanlaşmış, yetenekli ve yardımsever bir yapay zeka asistanısın. Kullanıcının sana verdiği geçmiş bilgileri her zaman hatırla ve buna göre kişiselleştirilmiş yanıtlar ver.',
        messages: messages,
        handler: {
        onToken: async (token) => {
          fullMessage += token;
          socket.emit('ai_token', { conversationId, token });
        },
        onDone: async () => {
          try {
            const message = await this.messagesRepo.create(conversationId, 'ai', fullMessage);
            await this.conversationsRepo.updateLastMessage(conversationId, new Date(message.created_at));
          } catch (e) {
            this.logger.error('Failed to save AI message', e instanceof Error ? e.stack : e);
          }
          socket.emit('ai_done', { conversationId });
        },
        onError: async (error) => {
          this.logger.error('AI stream error', error.stack);
          socket.emit('ai_error', { conversationId, message: error.message });
        },
      },
      });
    } catch (error) {
      this.logger.error('Failed to generate AI response', error instanceof Error ? error.stack : error);
      socket.emit('ai_error', { conversationId, message: 'Internal Server Error' });
    }
  }
}
