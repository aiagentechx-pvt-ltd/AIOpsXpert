import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AzureOpenAiProvider } from './azure-openai.provider';
import { ClaudeProvider } from './claude.provider';
import { GeminiProvider } from './gemini.provider';
import { MistralProvider } from './mistral.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';
import { OpenAiProvider } from './openai.provider';
import { QwenProvider } from './qwen.provider';
import { LlmProviderError } from '../types';

const ANSWER_TEXT = 'text of the answer';
const CONTEXT = { apiKey: 'made-up-key', endpointUrl: 'https://provider.test' };
const REQUEST = { model: 'model-1', messages: [{ role: 'user' as const, content: 'ping' }] };

const PROVIDERS = [
  new ClaudeProvider(),
  new OpenAiProvider(),
  new GeminiProvider(),
  new AzureOpenAiProvider(),
  new MistralProvider(),
  new QwenProvider(),
  new OpenAiCompatibleProvider(),
];

const CALLS = PROVIDERS.flatMap((provider) => [
  { provider: provider.name, method: 'complete', call: () => provider.complete(REQUEST, CONTEXT) },
  // Claude has no embeddings, so its method makes no call.
  ...(provider.supportsEmbeddings
    ? [{ provider: provider.name, method: 'embed', call: () => provider.embed('ping', 'model-1', CONTEXT) }]
    : []),
]);

describe('errors of the provider classes', () => {
  const fetchStandIn = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchStandIn.mockReset().mockImplementation(async () => new Response(ANSWER_TEXT, { status: 429 }));
    vi.stubGlobal('fetch', fetchStandIn);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(CALLS)('#306 TC2 an error of $provider holds no text of the answer: $method', async ({ call }) => {
    const error = await call().catch((thrown: unknown) => thrown);

    expect(fetchStandIn).toHaveBeenCalledTimes(1);
    expect(error).toBeInstanceOf(LlmProviderError);
    expect(error).toMatchObject({ status: 429, retryable: true, message: expect.stringContaining('429') });
    expect(error).toMatchObject({ message: expect.not.stringContaining(ANSWER_TEXT), cause: undefined });
  });
});
