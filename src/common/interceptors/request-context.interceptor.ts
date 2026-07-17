import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Observable } from 'rxjs';

declare module 'express-serve-static-core' {
  interface Request {
    context?: {
      userId: string;
      requestId: string;
    };
  }
}

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    const userId = (Array.isArray(req.headers['x-user-id'])
      ? req.headers['x-user-id'][0]
      : req.headers['x-user-id']) as string;
    const requestIdHeader = Array.isArray(req.headers['x-request-id'])
      ? req.headers['x-request-id'][0]
      : req.headers['x-request-id'];
    const requestId = requestIdHeader?.trim() || uuidv4();

    req.context = { userId, requestId };
    return next.handle();
  }
}
