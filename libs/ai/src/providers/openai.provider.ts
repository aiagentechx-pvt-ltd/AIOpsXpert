/**
 * OpenAI Chat Completions adapter.
 *
 * Also serves as the parent for OpenAI-compatible self-hosted servers (vLLM, Ollama,
 * LiteLLM) and Azure OpenAI — those override `endpointUrl` and optionally
 * `organizationId`. See OpenAiCompatibleProvider for the "any OpenAI-shaped API" case
 * and AzureOpenAiProvider for the slightly-different Azure URL shape.
 */

import { computeCostUsd } from '../pricing';
import { LlmProviderError } from '../types';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderInvokeContext } from '../types';

const DEFAULT_ENDPOINT = 'https://api.openai.com';

export class OpenAiProvider implements LlmProvider {
  readonly name = 'openai' as const;
  readonly supportsStreaming = true;
  readonly supportsTools = true;
  readonly supportsEmbeddings = true;

  async complete(req: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse> {
    const start = Date.now();
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/v1/chat/completions`;

    const body = {
      model: req.model,
      messages: req.messages,
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      stop: req.stop,
    };

    const headers: Record<string, string> = {
      authorization: `Bearer ${ctx.apiKey}`,
      'content-type': 'application/json',
    };
    if (ctx.organizationId) headers['openai-organization'] = ctx.organizationId;

    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new LlmProviderError(
        `OpenAI API ${res.status}: ${text.slice(0, 500)}`,
        'openai',
        res.status,
        isRetryableStatus(res.status),
      );
    }

    const json: any = await res.json();
    const choice = json.choices?.[0];
    const text = choice?.message?.content ?? '';
    const promptTokens = json.usage?.prompt_tokens ?? 0;
    const completionTokens = json.usage?.completion_tokens ?? 0;

    return {
      text,
      finishReason: mapFinishReason(choice?.finish_reason),
      usage: {
        promptTokens,
        completionTokens,
        costUsd: computeCostUsd(req.model, promptTokens, completionTokens),
      },
      latencyMs: Date.now() - start,
      raw: json,
    };
  }

  async embed(text: string, model: string, ctx: ProviderInvokeContext): Promise<number[]> {
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/v1/embeddings`;
    const headers: Record<string, string> = {
      authorization: `Bearer ${ctx.apiKey}`,
      'content-type': 'application/json',
    };
    if (ctx.organizationId) headers['openai-organization'] = ctx.organizationId;

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, input: text }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new LlmProviderError(
        `OpenAI embeddings ${res.status}: ${body.slice(0, 500)}`,
        'openai',
        res.status,
        isRetryableStatus(res.status),
      );
    }
    const json: any = await res.json();
    return json.data?.[0]?.embedding ?? [];
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function mapFinishReason(reason: string | undefined): LlmResponse['finishReason'] {
  switch (reason) {
    case 'stop':
      return 'stop';
    case 'length':
      return 'length';
    case 'tool_calls':
    case 'function_call':
      return 'tool_call';
    case 'content_filter':
      return 'content_filter';
    default:
      return 'unknown';
  }
}
