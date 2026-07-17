import { Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOkResponse, ApiOperation, ApiParam } from '@nestjs/swagger';

import { GatewayTrustGuard } from '../common/guards/gateway-trust.guard';
import { RequestContextInterceptor } from '../common/interceptors/request-context.interceptor';
import { CreateMessageDto } from './dto/create-message.dto';
import { CreateMessageWithAttachmentDto } from './dto/create-message-with-attachment.dto';
import { MessagesService } from './messages.service';
import { StreamableFile } from '@nestjs/common';
import type { UploadedImageFile } from '../media/media.service';

@UseGuards(GatewayTrustGuard)
@UseInterceptors(RequestContextInterceptor)
@Controller('conversations/:conversationId/messages')
export class MessagesController {
  constructor(private readonly service: MessagesService) {}

  @Get()
  list(
    @Param('conversationId') conversationId: string,
    @Query('take') take: string,
    @Query('cursor') cursor: string,
    @Req() req: Request,
  ) {
    const maybeTake = take ? Number(take) : undefined;
    return this.service.list(req.context!.userId, conversationId, maybeTake, cursor);
  }

  @Post()
  append(
    @Param('conversationId') conversationId: string,
    @Body() dto: CreateMessageDto,
    @Req() req: Request,
  ) {
    return this.service.append(req.context!.userId, conversationId, dto);
  }

  @Post('attachments')
  @UseInterceptors(FileInterceptor('file'))
  appendWithAttachment(
    @Param('conversationId') conversationId: string,
    @UploadedFile() file: UploadedImageFile,
    @Body() dto: CreateMessageWithAttachmentDto,
    @Req() req: Request,
  ) {
    return this.service.appendWithAttachment(req.context!.userId, conversationId, dto, file);
  }

  @Get(':messageId/attachments/:attachmentId')
  @ApiOperation({ summary: 'Mesaj ekini indir (image)' })
  @ApiParam({ name: 'messageId', type: String })
  @ApiParam({ name: 'attachmentId', type: String })
  @ApiOkResponse({ description: 'Binary image stream' })
  async downloadAttachment(
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @Req() req: Request,
  ): Promise<StreamableFile> {
    const result = await this.service.streamAttachment(req.context!.userId, conversationId, messageId, attachmentId);
    return new StreamableFile(result.stream, {
      type: result.mimeType,
      disposition: `inline; filename="${result.filename}"`,
    });
  }
}
