import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

import { ConfigService } from '../config/config.service';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.redisUrl, {
      lazyConnect: true,
    });
    void this.client.connect().catch((error) => {
      // eslint-disable-next-line no-console
      console.error('[redis] connection error', error);
    });
  }

  getClient() {
    return this.client;
  }

  async onModuleDestroy() {
    await this.client.quit();
  }
}
