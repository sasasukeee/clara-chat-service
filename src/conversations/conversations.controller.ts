import { Body, Controller, Get, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';

import { GatewayTrustGuard } from '../common/guards/gateway-trust.guard';
import { RequestContextInterceptor } from '../common/interceptors/request-context.interceptor';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ConversationsService } from './conversations.service';

@UseGuards(GatewayTrustGuard)
@UseInterceptors(RequestContextInterceptor)
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly service: ConversationsService) {}

  @Post()
  create(@Body() dto: CreateConversationDto, @Req() req: Request) {
    const userId = req.context!.userId;
    return this.service.create(userId, dto);
  }

  @Get()
  list(@Req() req: Request) {
    return this.service.list(req.context!.userId);
  }

  @Get(':id')
  get(@Param('id') id: string, @Req() req: Request) {
    return this.service.get(req.context!.userId, id);
  }

  @Post(':id/reset')
  reset(@Param('id') id: string, @Req() req: Request) {
    return this.service.reset(req.context!.userId, id);
  }
}
