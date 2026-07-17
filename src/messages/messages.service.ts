import { Injectable, NotFoundException, BadRequestException, NotFoundException as NotFound } from '@nestjs/common';
import * as path from 'path';
import { createReadStream } from 'fs';

import { ConversationsRepository } from '../conversations/conversations.repository';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesRepository } from './messages.repository';
import { MediaService, type UploadedImageFile } from '../media/media.service';
import { AttachmentsService } from '../attachments/attachments.service';
import { CreateMessageWithAttachmentDto } from './dto/create-message-with-attachment.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MessagesService {
  constructor(
    private readonly repo: MessagesRepository,
    private readonly conversations: ConversationsRepository,
    private readonly media: MediaService,
    private readonly attachments: AttachmentsService,
    private readonly prisma: PrismaService,
  ) {}

  async list(userId: string, conversationId: string, take?: number, cursor?: string) {
    await this.ensureOwnership(userId, conversationId);
    const messages = await this.repo.list(conversationId, take, cursor);
    return messages.map((m) => this.normalizeMessage(m));
  }

  async append(userId: string, conversationId: string, dto: CreateMessageDto) {
    await this.ensureOwnership(userId, conversationId);
    const message = await this.repo.create(conversationId, dto.role, dto.content);
    await this.conversations.updateLastMessage(conversationId, new Date(message.created_at));
    await this.setConversationTitleIfEmpty(conversationId, message.content);
    return message;
  }

  async appendWithAttachment(
    userId: string,
    conversationId: string,
    dto: CreateMessageWithAttachmentDto,
    file?: UploadedImageFile,
  ) {
    await this.ensureOwnership(userId, conversationId);
    if (!file) {
      throw new BadRequestException('File is required');
    }
    const role = dto.role ?? 'user';
    const content = dto.content ?? '';

    const saved = await this.media.saveImage(userId, conversationId, file);

    try {
      const { message, attachment } = await this.prisma.$transaction(async (tx) => {
        const createdMessage = await this.repo.create(conversationId, role, content, tx);
        const createdAttachment = await this.attachments.createImageAttachment(
          {
            messageId: createdMessage.id,
            conversationId,
            path: saved.path,
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
            width: saved.width,
            height: saved.height,
          },
          tx,
        );

        await this.conversations.updateLastMessage(conversationId, new Date(createdMessage.created_at), tx);
        await this.setConversationTitleIfEmpty(conversationId, createdMessage.content, tx);

        return { message: createdMessage, attachment: createdAttachment };
      });

      return this.normalizeMessage({
        ...message,
        message_attachments: [attachment],
      });
    } catch (error) {
      await this.media.safeDelete(saved.absPath).catch(() => undefined);
      throw error;
    }
  }

  async streamAttachment(userId: string, conversationId: string, messageId: string, attachmentId: string) {
    await this.ensureOwnership(userId, conversationId);
    const attachment = await this.attachments.findById(attachmentId, conversationId, messageId);
    if (!attachment) {
      throw new NotFound('Attachment not found');
    }

    const storageRoot = path.resolve(process.cwd(), 'storage');
    const relativePath = attachment.path.replace(/^[/\\]+/, '');
    const absolutePath = path.resolve(process.cwd(), relativePath);
    if (!absolutePath.startsWith(storageRoot)) {
      throw new NotFound('Attachment not found');
    }

    return {
      stream: createReadStream(absolutePath),
      mimeType: attachment.mime_type || 'application/octet-stream',
      filename: path.basename(absolutePath),
    };
  }

  private normalizeMessage(message: any) {
    if (message?.message_attachments) {
      message.message_attachments = message.message_attachments.map((att: any) => ({
        ...att,
        size_bytes: typeof att.size_bytes === 'bigint' ? Number(att.size_bytes) : att.size_bytes,
      }));
    }
    return message;
  }

  private async ensureOwnership(userId: string, conversationId: string) {
    const convo = await this.conversations.findById(userId, conversationId);
    if (!convo) throw new NotFoundException('Conversation not found');
  }

  private setConversationTitleIfEmpty(conversationId: string, content: string, client?: any) {
    const title = content?.trim() || 'Görsel mesajı';
    return this.conversations.setTitleIfEmpty(conversationId, title, client);
  }
}
