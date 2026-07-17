import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Socket } from 'socket.io';

import { ConfigService } from '../../config/config.service';

@Injectable()
export class GatewayTrustGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const type = context.getType();
    const { headers, name } =
      type === 'ws'
        ? this.extractWsHeaders(context.switchToWs().getClient<Socket>())
        : this.extractHttpHeaders(context.switchToHttp().getRequest<Request>());

    const userId = headers['x-user-id'];
    if (!userId || userId.trim().length === 0) {
      throw new UnauthorizedException('Missing x-user-id');
    }

    const shared = this.config.gatewaySecret;
    if (shared) {
      const incoming = headers['x-gateway-secret'];
      if (incoming !== shared) {
        throw new UnauthorizedException('Invalid gateway secret');
      }
    }

    return true;
  }

  private extractHttpHeaders(req: Request) {
    const rawUserId = req.headers['x-user-id'];
    const rawSecret = req.headers['x-gateway-secret'];

    return {
      name: 'http' as const,
      headers: {
        'x-user-id': Array.isArray(rawUserId) ? rawUserId[0]?.trim() : rawUserId?.trim(),
        'x-gateway-secret': Array.isArray(rawSecret) ? rawSecret[0]?.trim() : rawSecret?.trim(),
      },
    };
  }

  private extractWsHeaders(client: Socket) {
    const rawUserId = client.handshake?.headers?.['x-user-id'];
    const rawSecret = client.handshake?.headers?.['x-gateway-secret'];

    return {
      name: 'ws' as const,
      headers: {
        'x-user-id': Array.isArray(rawUserId) ? rawUserId[0]?.trim() : rawUserId?.trim(),
        'x-gateway-secret': Array.isArray(rawSecret) ? rawSecret[0]?.trim() : rawSecret?.trim(),
      },
    };
  }
}
