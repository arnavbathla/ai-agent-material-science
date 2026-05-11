import type {
  ModelProvider,
  GenerateInput,
  ModelResponse,
  StreamChunk,
} from './types';
import type { ZodTypeAny } from 'zod';

/**
 * AWS Bedrock provider stub. Wired to the same interface so the rest of the
 * app sees it; throws cleanly if anyone actually tries to use it without an
 * implementation. The agent runtime never picks it unless a user explicitly
 * configures it in Settings.
 */
export class BedrockProvider implements ModelProvider {
  id = 'bedrock';
  displayName = 'AWS Bedrock (stub)';
  supportsToolCalling = true;
  supportsStreaming = false;
  models = ['anthropic.claude-3-5-sonnet-20240620-v1:0'];

  isAvailable(): boolean {
    return false; // Always false in this build; Settings page will show "stub".
  }

  async generate(_model: string, _input: GenerateInput): Promise<ModelResponse> {
    throw new Error('BedrockProvider is a stub in this build');
  }

  async *stream(_model: string, _input: GenerateInput): AsyncIterable<StreamChunk> {
    throw new Error('BedrockProvider is a stub in this build');
  }

  async generateObject<T>(_model: string, _schema: ZodTypeAny, _input: GenerateInput): Promise<T> {
    throw new Error('BedrockProvider is a stub in this build');
  }
}
