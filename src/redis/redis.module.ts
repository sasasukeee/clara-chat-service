import { Global, Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module';
import { ConfigService } from '../config/config.service';
import { RedisService } from './redis.service';
import { RateLimitService } from './rate-limit.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisService, RateLimitService],
  exports: [RedisService, RateLimitService],
})
export class RedisModule {}
