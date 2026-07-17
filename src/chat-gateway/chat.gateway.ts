import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { UseGuards } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';

import { GatewayTrustGuard } from '../common/guards/gateway-trust.guard';
import { ChatGatewayService } from './chat.gateway.service';

@WebSocketGateway({ path: '/ws', cors: { origin: '*' } })
@UseGuards(GatewayTrustGuard)
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly service: ChatGatewayService) {}

  handleConnection(client: Socket) {
    this.service.attachContext(client);
  }

  handleDisconnect(client: Socket) {
    this.service.detachContext(client);
  }

  @SubscribeMessage('join_conversation')
  async joinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string },
  ) {
    await this.service.joinConversation(client, payload.conversationId);
    return { joined: payload.conversationId };
  }

  @SubscribeMessage('user_message')
  async handleUserMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string; content: string },
  ) {
    await this.service.handleUserMessage(client, payload.conversationId, payload.content);
  }
}
