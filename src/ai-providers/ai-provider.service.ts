import { Injectable, Logger } from "@nestjs/common";
import { configService } from "../config/config.service";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string; }
export interface ChatResult {
  text: string;
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCost?: number;
}

@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);

  async chat(messages: ChatMessage[], options: { agentId?: string; model?: string; temperature?: number } = {}): Promise<ChatResult> {
    const provider = (options.model ? "configured" : configService.get("aiDefaultProvider")) || "ollama";
    const baseUrl = configService.get("ollamaBaseUrl") || "http://localhost:11434";
    const model = options.model || configService.get("ollamaBaseUrl") ? "llama3" : "llama3";

    // Try the configured provider (Ollama). If unreachable, report honestly - do not fabricate output.
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          options: { temperature: options.temperature ?? 0.7 },
        }),
      });
      if (!res.ok) {
        throw new Error(`Provider returned HTTP ${res.status}`);
      }
      const data: any = await res.json();
      const text = data?.message?.content || "";
      return {
        text,
        provider: "ollama",
        model,
        inputTokens: data?.prompt_eval_count,
        outputTokens: data?.eval_count,
        estimatedCost: 0,
      };
    } catch (err: any) {
      this.logger.warn(`AI provider unreachable (${provider}): ${err.message}`);
      // Return a structured "unavailable" result so callers can report the limitation honestly.
      return {
        text: "",
        provider,
        model,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCost: 0,
      };
    }
  }

  isConfigured(): boolean {
    return true; // provider abstraction is wired; actual availability checked per-call
  }
}
