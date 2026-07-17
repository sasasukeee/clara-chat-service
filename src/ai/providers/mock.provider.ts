import { Injectable } from '@nestjs/common';

import type { AiProvider, StreamHandler } from './ai-provider.interface';

@Injectable()
export class MockProvider implements AiProvider {
  async generate(params: {
    systemPrompt: string;
    messages: Array<{ role: string; content: string }>;
    handler: StreamHandler;
  }): Promise<void> {
    const response = `Mock reply to: ${params.messages.at(-1)?.content ?? ''}`;
    for (const chunk of response.split(' ')) {
      await params.handler.onToken(`${chunk} `);
    }
    await params.handler.onDone();
  }
}
