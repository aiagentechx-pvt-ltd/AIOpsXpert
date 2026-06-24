/**
 * Google Gemini adapter — `v1beta/models/{model}:generateContent` shape.
 *
 * Gemini's API differs from OpenAI/Claude in three places we handle here:
 *   - System prompts go in `systemInstruction`, not as a message.
 *   - Roles are `user` and `model` (not `assistant`).
 *   - Auth is `?key=` query string OR `x-goog-api-key` header — we use the header.
 */

import { computeCostUsd } from '../pricing';
import { LlmProviderError } from '../types';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderInvokeContext } from '../types';

const DEFAULT_ENDPOINT = 'https://generativelanguage.googleapis.com';

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini' as const;
  readonly supportsStreaming = true;
  readonly supportsTools = true;
  readonly supportsEmbeddings = true;

  async complete(req: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse> {
    const start = Date.now();
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/v1beta/models/${encodeURIComponent(req.model)}:generateContent`;

    const systemInstruction = req.messages
      .filter((m) => m.role === 'system')
      .map((m) => ({ parts: [{ text: m.content }] }))[0];

    const contents = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const body = {
      systemInstruction,
      contents,
      generationConfig: {
        maxOutputTokens: req.maxTokens,
        temperature: req.temperature,
        stopSequences: req.stop,
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': ctx.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Gemini API ${res.status}: ${text.slice(0, 500)}`,
        'gemini',
        res.status,
        isRetryableStatus(res.status),
      );
    }

    const json: any = await res.json();
    const candidate = json.candidates?.[0];
    const text = candidate?.content?.parts?.map((p: any) => p.text).join('') ?? '';
    const promptTokens = json.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = json.usageMetadata?.candidatesTokenCount ?? 0;

    return {
      text,
      finishReason: mapFinishReason(candidate?.finishReason),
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
    const url = `${ctx.endpointUrl ?? DEFAULT_ENDPOINT}/v1beta/models/${encodeURIComponent(model)}:embedContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': ctx.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ content: { parts: [{ text }] } }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Gemini embeddings ${res.status}: ${body.slice(0, 500)}`,
        'gemini',
        res.status,
        isRetryableStatus(res.status),
      );
    }
    const json: any = await res.json();
    return json.embedding?.values ?? [];
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function mapFinishReason(reason: string | undefined): LlmResponse['finishReason'] {
  switch (reason) {
    case 'STOP':
      return 'stop';
    case 'MAX_TOKENS':
      return 'length';
    case 'SAFETY':
    case 'RECITATION':
      return 'content_filter';
    default:
      return 'unknown';
  }
}
