import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { AiProvider, StreamHandler } from './ai-provider.interface';
import * as fs from 'fs';
import * as path from 'path';

interface ApiKeyConfig {
  provider: string;
  key: string;
  primary_model?: string;
  fallback_model?: string;
}

@Injectable()
export class AiServiceProvider implements AiProvider, OnModuleInit {
  private readonly logger = new Logger(AiServiceProvider.name);
  private keys: ApiKeyConfig[] = [];
  private currentIndex = 0;

  onModuleInit() {
    this.loadKeys();
  }

  private loadKeys() {
    try {
      if (process.env.API_KEYS_JSON) {
        this.keys = JSON.parse(process.env.API_KEYS_JSON);
        this.logger.log(`Loaded ${this.keys.length} API keys from environment variables.`);
        return;
      }

      const keysPath = path.resolve(process.cwd(), 'apikeys.json');
      if (fs.existsSync(keysPath)) {
        const fileContent = fs.readFileSync(keysPath, 'utf-8');
        this.keys = JSON.parse(fileContent);
        this.logger.log(`Loaded ${this.keys.length} API keys from apikeys.json.`);
      } else {
        this.logger.warn(`apikeys.json not found and API_KEYS_JSON env variable is not set.`);
      }
    } catch (e) {
      this.logger.error('Failed to load API keys', e instanceof Error ? e.stack : String(e));
    }
  }

  async generate(params: {
    systemPrompt: string;
    messages: Array<{ role: string; content: string }>;
    handler: StreamHandler;
  }): Promise<void> {
    if (this.keys.length === 0) {
      await params.handler.onError(new Error("Sistemde API anahtarı bulunamadı. Lütfen apikeys.json dosyasını kontrol edin."));
      return;
    }

    // AI servisinden kopyalanan kalıcı (hardcoded) system prompt
    const systemPrompt = "Sen yetenekli ve tıbbi bir yapay zeka asistanısın (Clara). Asla boş yapma, gereksiz uzatma. Sorulan sorulara her zaman 2-4 cümle ile net, kısa ve öz cevap ver. Kullanıcının daha önceki mesajlarda verdiği bilgileri (yaş, şikayet vb.) hatırla. ÇOK ÖNEMLİ: Sen polip segmentasyonu ve görsel analizi YAPABİLİYORSUN. Kullanıcı sana bir tıbbi görsel (örneğin endoskopi) gönderdiğinde bunu otomatik analiz edip polipleri tespit ediyorsun. Biri sana bunu sorarsa yapabildiğini söyle ve görsel yüklemesini iste.";

    const formattedMessages = [
      { role: "system", content: systemPrompt },
      ...params.messages.map(m => ({
        role: m.role === 'ai' ? 'assistant' : m.role,
        content: m.content
      }))
    ];

    const totalKeys = this.keys.length;
    let attempts = 0;

    while (attempts < totalKeys) {
      const keyConfig = this.keys[this.currentIndex];
      const provider = keyConfig.provider?.toLowerCase();
      let primaryModel = keyConfig.primary_model;
      const fallbackModel = keyConfig.fallback_model;

      if (provider === "gemini" && !primaryModel) {
        primaryModel = "gemini-2.0-flash";
      }

      const modelsToTry: string[] = [];
      if (primaryModel) modelsToTry.push(primaryModel);
      if (fallbackModel) modelsToTry.push(fallbackModel);

      for (const model of modelsToTry) {
        try {
          this.logger.log(`Trying provider: ${provider}, model: ${model} with key index ${this.currentIndex}`);
          let answerText = "";

          if (provider === "openrouter") {
            answerText = await this.callOpenRouter(keyConfig, model, formattedMessages);
          } else if (provider === "groq") {
            answerText = await this.callGroq(keyConfig, model, formattedMessages);
          } else if (provider === "gemini") {
            answerText = await this.callGemini(keyConfig, model, formattedMessages);
          } else {
            throw new Error(`Unknown provider: ${provider}`);
          }

          // Simulate streaming behavior
          const words = answerText.split(' ');
          for (const word of words) {
            await params.handler.onToken(`${word} `);
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          await params.handler.onDone();
          return;

        } catch (e: any) {
          const status = e?.cause?.status || e?.response?.status;
          if ([429, 403, 400, 503, 500, 502].includes(status)) {
            this.logger.warn(`${provider} ${model} failed with status ${status}. Trying next...`);
            continue;
          } else {
            this.logger.error(`Error calling ${provider} ${model}`, e instanceof Error ? e.stack : String(e));
            continue;
          }
        }
      }

      this.currentIndex = (this.currentIndex + 1) % totalKeys;
      attempts++;
    }

    await params.handler.onError(new Error("Şu an servisler aşırı yoğun veya tüm API kotaları dolmuş durumda. Lütfen daha sonra tekrar deneyin."));
  }

  private async callOpenRouter(keyConfig: ApiKeyConfig, model: string, messages: any[]): Promise<string> {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${keyConfig.key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Clara AI"
      },
      body: JSON.stringify({ model, messages })
    });

    if (!response.ok) {
      const err = new Error(`OpenRouter failed: ${response.statusText}`);
      (err as any).cause = { status: response.status };
      throw err;
    }

    const result = await response.json();
    return result.choices[0].message.content;
  }

  private async callGroq(keyConfig: ApiKeyConfig, model: string, messages: any[]): Promise<string> {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${keyConfig.key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ model, messages })
    });

    if (!response.ok) {
      const err = new Error(`Groq failed: ${response.statusText}`);
      (err as any).cause = { status: response.status };
      throw err;
    }

    const result = await response.json();
    return result.choices[0].message.content;
  }

  private async callGemini(keyConfig: ApiKeyConfig, model: string, messages: any[]): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keyConfig.key}`;
    
    let combinedPrompt = "";
    for (const m of messages) {
      const role = m.role === "system" ? "System" : (m.role === "assistant" ? "AI" : "User");
      combinedPrompt += `${role}:\n${m.content}\n\n`;
    }

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: combinedPrompt.trim() }] }]
      })
    });

    if (!response.ok) {
      const err = new Error(`Gemini failed: ${response.statusText}`);
      (err as any).cause = { status: response.status };
      throw err;
    }

    const result = await response.json();
    try {
      return result.candidates[0].content.parts[0].text;
    } catch (e) {
      throw new Error(`Unexpected Gemini response format: ${JSON.stringify(result)}`);
    }
  }
}
