import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private readonly config: NestConfigService) {}

  get postgresUrl(): string {
    return this.require('DATABASE_URL');
  }

  get redisUrl(): string {
    return this.require('REDIS_URL');
  }

  get gatewaySecret(): string | undefined {
    return this.config.get<string>('GATEWAY_SHARED_SECRET')?.trim() || undefined;
  }

  get aiProvider(): string {
    return this.config.get<string>('AI_PROVIDER')?.trim() || 'openai';
  }

  get aiApiKey(): string {
    return this.require('AI_API_KEY');
  }

  get rateLimitUserPerMinute(): number {
    const raw = this.config.get<string>('RATE_LIMIT_USER_PER_MINUTE');
    const n = raw ? Number(raw) : 60;
    return Number.isFinite(n) && n > 0 ? n : 60;
  }

  private require(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new Error(`Missing config: ${key}`);
    return value;
  }
}
