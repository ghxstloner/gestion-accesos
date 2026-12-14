export type AiProviderId = 'ANTHROPIC' | 'OPENAI' | 'GEMINI';

export const AI_PROVIDERS: Record<
  AiProviderId,
  { name: string; vendor: string; defaultModel: string; envKey: string }
> = {
  ANTHROPIC: {
    name: 'Claude',
    vendor: 'Anthropic',
    defaultModel: 'claude-opus-5-5',
    envKey: 'ANTHROPIC_API_KEY',
  },
  OPENAI: {
    name: 'ChatGPT',
    vendor: 'OpenAI',
    defaultModel: 'gpt-6.3-astra',
    envKey: 'OPENAI_API_KEY',
  },
  GEMINI: {
    name: 'Gemini',
    vendor: 'Google',
    defaultModel: 'gemini-3.8-flash',
    envKey: 'GEMINI_API_KEY',
  },
};

export const AI_PROVIDER_IDS = Object.keys(AI_PROVIDERS) as AiProviderId[];

/** Claude models that accept the server-side refusal fallback. */
export const CLAUDE_FALLBACK_MODELS = new Set([
  'claude-fable-5-2',
  'claude-fable-5-1',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-sonnet-5-5',
]);
