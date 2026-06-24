/**
 * Alibaba Qwen (DashScope) adapter.
 *
 * Qwen exposes two API surfaces — the legacy DashScope shape and the newer
 * OpenAI-compatible endpoint at `/compatible-mode/v1`. We use the compatible mode
 * because it lets us share the OpenAI response parser; the only delta is the base URL
 * and authentication header naming.
 *
 * Default base URL is the Singapore region — closer to Indian factories than the
 * Beijing region and avoids the data-export approvals that mainland-China regions
 * require for cross-border traffic. Tenants in mainland China should override
 * `endpointUrl` to the Beijing endpoint.
 */

import { computeCostUsd } from '../pricing';
import { LlmProviderError } from '../types';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderInvokeContext } from '../types';

const DEFAULT_ENDPOINT = 'https://dashscope-intl.aliyuncs.com';

export class QwenProvider implements LlmProvider {
  readonly name = 'qwen' as const;
  readonly supportsStreaming = true;
  readonly supportsTools = true;
  readonly supportsEmbeddings = true;

  async complete(req: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse> {
    const start = Date.now();
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/compatible-mode/v1/chat/completions`;

    const body = {
      model: req.model,
      messages: req.messages,
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      stop: req.stop,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${ctx.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Qwen API ${res.status}: ${text.slice(0, 500)}`,
        'qwen',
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
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/compatible-mode/v1/embeddings`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${ctx.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, input: text }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Qwen embeddings ${res.status}: ${body.slice(0, 500)}`,
        'qwen',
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
      return 'tool_call';
    default:
      return 'unknown';
  }
}
