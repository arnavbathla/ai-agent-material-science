import type { ModelProvider } from './types';
import { LocalMockProvider } from './local-mock';
import { OpenAIProvider } from './openai';
import { AnthropicProvider } from './anthropic';
import { GeminiProvider } from './gemini';
import { BedrockProvider } from './bedrock';

const providers: ModelProvider[] = [
  new LocalMockProvider(),
  new OpenAIProvider(),
  new AnthropicProvider(),
  new GeminiProvider(),
  new BedrockProvider(),
];

export function listProviders(): ModelProvider[] {
  return providers;
}

export function getProvider(id: string): ModelProvider {
  const p = providers.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown model provider '${id}'`);
  return p;
}

export function defaultProviderId(): string {
  const id = process.env.DEFAULT_MODEL_PROVIDER ?? 'local-mock';
  return providers.some((p) => p.id === id) ? id : 'local-mock';
}

export function defaultModelName(providerId = defaultProviderId()): string {
  const env = process.env.DEFAULT_MODEL_NAME;
  if (env) return env;
  const provider = getProvider(providerId);
  return provider.models[0];
}

export async function listAvailableProviders(): Promise<{ id: string; available: boolean; displayName: string; models: string[] }[]> {
  const results = await Promise.all(
    providers.map(async (p) => ({
      id: p.id,
      displayName: p.displayName,
      models: p.models,
      available: Boolean(await p.isAvailable()),
    })),
  );
  return results;
}
