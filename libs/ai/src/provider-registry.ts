/**
 * Registry of available LLM providers. Each provider is registered at module init by
 * the AI module; the router asks the registry to resolve a provider by name when
 * dispatching a credential.
 *
 * Why a registry (not direct imports): keeps the router decoupled from the concrete
 * adapters, so tests can register a `MockProvider`, and integration code can register
 * a self-hosted provider with custom base URL without touching the router.
 */

import type { AiProviderName } from '@aiopsxpert/domain';
import type { LlmProvider } from './types';

export class LlmProviderRegistry {
  private readonly providers = new Map<AiProviderName, LlmProvider>();

  register(provider: LlmProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: AiProviderName): LlmProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(
        `LLM provider "${name}" is not registered. Available: ${[...this.providers.keys()].join(', ')}`,
      );
    }
    return provider;
  }

  list(): AiProviderName[] {
    return [...this.providers.keys()];
  }
}
