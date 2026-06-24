/**
 * Anthropic Claude adapter.
 *
 * Uses the Messages API (https://docs.anthropic.com/claude/reference/messages_post).
 * System prompts go in a dedicated `system` field, not as a message — different from
 * OpenAI's shape, so we extract the first system message if present.
 *
 * Default model: `claude-sonnet-4-6` (the platform default per memory[currentDate]
 * 2026-05).
 */

import { computeCostUsd } from '../pricing';
import { LlmProviderError } from '../types';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderInvokeContext } from '../types';

const DEFAULT_ENDPOINT = 'https://api.anthropic.com';

export class ClaudeProvider implements LlmProvider {
  readonly name = 'claude' as const;
  readonly supportsStreaming = true;
  readonly supportsTools = true;
  readonly supportsEmbeddings = false;

  async complete(req: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse> {
    const start = Date.now();
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/v1/messages`;

    const system = req.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n') || undefined;
    const messages = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const body = {
      model: req.model,
      max_tokens: req.maxTokens ?? 1024,
      temperature: req.temperature,
      stop_sequences: req.stop,
      system,
      messages,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'x-api-key': ctx.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Claude API ${res.status}: ${text.slice(0, 500)}`,
        'claude',
        res.status,
        isRetryableStatus(res.status),
      );
    }

    const json: any = await res.json();
    const text = Array.isArray(json.content)
      ? json.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
      : '';
    const promptTokens = json.usage?.input_tokens ?? 0;
    const completionTokens = json.usage?.output_tokens ?? 0;

    return {
      text,
      finishReason: mapFinishReason(json.stop_reason),
      usage: {
        promptTokens,
        completionTokens,
        costUsd: computeCostUsd(req.model, promptTokens, completionTokens),
      },
      latencyMs: Date.now() - start,
      raw: json,
    };
  }

  async embed(): Promise<number[]> {
    throw new LlmProviderError('Claude does not provide an embeddings API', 'claude', 400, false);
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function mapFinishReason(reason: string | undefined): LlmResponse['finishReason'] {
  switch (reason) {
    case 'end_turn':
    case 'stop_sequence':
      return 'stop';
    case 'max_tokens':
      return 'length';
    case 'tool_use':
      return 'tool_call';
    default:
      return 'unknown';
  }
}
