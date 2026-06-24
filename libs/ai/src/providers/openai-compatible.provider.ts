/**
 * Generic OpenAI-compatible adapter for self-hosted models.
 *
 * Works with anything that speaks the OpenAI Chat Completions and Embeddings shapes:
 *   - vLLM        (https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html)
 *   - Ollama      (set base URL to http://<host>:11434/v1)
 *   - LiteLLM     (universal proxy in front of any model)
 *   - LocalAI, Text Generation WebUI, etc.
 *
 * The tenant configures `endpointUrl` on the credential. The API key is whatever the
 * self-hosted server expects (Ollama is unauthenticated by default — use a stub key
 * like "ollama-local" and rely on network-level controls).
 *
 * This adapter is identical to OpenAiProvider in shape but registers under the
 * `self-hosted` provider name, so the credential UI can present it as a separate
 * "self-hosted" option.
 */

import { OpenAiProvider } from './openai.provider';

export class OpenAiCompatibleProvider extends OpenAiProvider {
  // @ts-ignore
  readonly name = 'self-hosted' as const;
}
