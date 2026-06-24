/**
 * Azure OpenAI Service adapter.
 *
 * Differences from the OpenAI public API:
 *   - The endpoint URL embeds the deployment name + API version:
 *       https://<resource>.openai.azure.com/openai/deployments/<deployment>/chat/completions?api-version=2024-08-01-preview
 *   - The auth header is `api-key`, not `Authorization: Bearer`.
 *   - The `model` field in the request body is ignored — the deployment name in the
 *     URL determines which model is used.
 *
 * In our model, `endpointUrl` on the credential holds the resource base URL
 * (https://<resource>.openai.azure.com), the routing's `modelId` holds the deployment
 * name, and `organizationId` is unused. The API version is read from
 * `AZURE_OPENAI_API_VERSION` env or defaults to a known-good value.
 */

import { computeCostUsd } from '../pricing';
import { LlmProviderError } from '../types';
import type { LlmProvider, LlmRequest, LlmResponse, ProviderInvokeContext } from '../types';

const DEFAULT_API_VERSION = '2024-08-01-preview';

export class AzureOpenAiProvider implements LlmProvider {
  readonly name = 'azure-openai' as const;
  readonly supportsStreaming = true;
  readonly supportsTools = true;
  readonly supportsEmbeddings = true;

  async complete(req: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse> {
    const start = Date.now();
    if (!ctx.endpointUrl) {
      throw new LlmProviderError(
        'Azure OpenAI requires endpointUrl (the resource base URL)',
        'azure-openai',
        400,
        false,
      );
    }
    const apiVersion = process.env.AZURE_OPENAI_API_VERSION ?? DEFAULT_API_VERSION;
    const url =
      `${ctx.endpointUrl.replace(/\/$/, '')}/openai/deployments/` +
      `${encodeURIComponent(req.model)}/chat/completions?api-version=${apiVersion}`;

    const body = {
      messages: req.messages,
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      stop: req.stop,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'api-key': ctx.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Azure OpenAI ${res.status}: ${text.slice(0, 500)}`,
        'azure-openai',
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
    if (!ctx.endpointUrl) {
      throw new LlmProviderError('Azure OpenAI requires endpointUrl', 'azure-openai', 400, false);
    }
    const apiVersion = process.env.AZURE_OPENAI_API_VERSION ?? DEFAULT_API_VERSION;
    const url =
      `${ctx.endpointUrl.replace(/\/$/, '')}/openai/deployments/` +
      `${encodeURIComponent(model)}/embeddings?api-version=${apiVersion}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'api-key': ctx.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ input: text }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new LlmProviderError(
        `Azure OpenAI embeddings ${res.status}: ${body.slice(0, 500)}`,
        'azure-openai',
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
    case 'content_filter':
      return 'content_filter';
    default:
      return 'unknown';
  }
}
