export type StreamHandler = {
  onToken: (token: string) => Promise<void> | void;
  onDone: () => Promise<void> | void;
  onError: (error: Error) => Promise<void> | void;
};

export interface AiProvider {
  generate(params: { systemPrompt: string; messages: Array<{ role: string; content: string }>; handler: StreamHandler }): Promise<void>;
}
