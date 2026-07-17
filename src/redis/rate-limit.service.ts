import { Injectable } from '@nestjs/common';
import type Redis from 'ioredis';

import { ConfigService } from '../config/config.service';
import { RedisService } from './redis.service';

@Injectable()
export class RateLimitService {
  private readonly redis: Redis;
  private readonly perMinute: number;

  constructor(redisService: RedisService, config: ConfigService) {
    this.redis = redisService.getClient();
    this.perMinute = config.rateLimitUserPerMinute;
  }

  async consume(userId: string, key: string) {
    const bucket = `rl:${userId}:${key}`;
    const ttl = 60;
    const multi = this.redis.multi();
    multi.incr(bucket);
    multi.expire(bucket, ttl, 'NX');
    const execResult = await multi.exec();
    const value = Number(execResult?.[0]?.[1] ?? 0);
    if (value > this.perMinute) {
      const ttlLeft = await this.redis.ttl(bucket);
      throw new Error(`Rate limit exceeded. Try again in ${ttlLeft}s`);
    }
  }
}
