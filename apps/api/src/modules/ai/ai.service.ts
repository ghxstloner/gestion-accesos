import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { ApiError as GeminiApiError, GoogleGenAI } from '@google/genai';
import { PrismaService } from '../../common/infrastructure/prisma/prisma.service';
import { decryptSecret } from '../../common/infrastructure/crypto/secret-cipher';
import {
  AI_PROVIDERS,
  AI_PROVIDER_IDS,
  CLAUDE_FALLBACK_MODELS,
  type AiProviderId,
} from './ai.providers';
import {
  SGA_SYSTEM_PROMPT,
  userContextMessage,
  type AiUserContext,
} from './ai.prompt';
import type { AuthenticatedUser } from '../../common/presentation/decorators/authenticated-user';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface ProviderConfig {
  id: AiProviderId;
  apiKey: string | null;
  model: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async settings() {
    return this.prisma.systemSetting.upsert({
      where: { id: 'global' },
      create: { id: 'global' },
      update: {},
    });
  }

  private async providerConfigs(): Promise<
    Record<AiProviderId, ProviderConfig> & { defaultProvider: AiProviderId }
  > {
    const row = await this.settings();
    const config = (
      id: AiProviderId,
      stored: string | null,
      model: string | null,
    ): ProviderConfig => ({
      id,
      apiKey:
        decryptSecret(stored) ?? process.env[AI_PROVIDERS[id].envKey] ?? null,
      model: model?.trim() || AI_PROVIDERS[id].defaultModel,
    });
    const defaultProvider = AI_PROVIDER_IDS.includes(
      row.aiDefaultProvider as AiProviderId,
    )
      ? (row.aiDefaultProvider as AiProviderId)
      : 'ANTHROPIC';
    return {
      defaultProvider,
      ANTHROPIC: config('ANTHROPIC', row.anthropicApiKey, row.anthropicModel),
      OPENAI: config('OPENAI', row.openaiApiKey, row.openaiModel),
      GEMINI: config('GEMINI', row.geminiApiKey, row.geminiModel),
    };
  }

  async providers() {
    const configs = await this.providerConfigs();
    return {
      defaultProvider: configs.defaultProvider,
      providers: AI_PROVIDER_IDS.map((id) => ({
        id,
        name: AI_PROVIDERS[id].name,
        vendor: AI_PROVIDERS[id].vendor,
        model: configs[id].model,
        configured: Boolean(configs[id].apiKey),
      })),
    };
  }

  private async userContext(user: AuthenticatedUser): Promise<AiUserContext> {
    const [row, settings] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: user.userId },
        select: {
          firstName: true,
          lastName: true,
          company: { select: { legalName: true, tradeName: true } },
        },
      }),
      this.settings(),
    ]);
    return {
      name: row ? `${row.firstName} ${row.lastName}` : user.email,
      roles: user.roles,
      companyName: row?.company?.tradeName ?? row?.company?.legalName ?? null,
      systemName: settings.companyName,
    };
  }

  /**
   * Streams the assistant reply as text chunks. Throws before the first chunk
   * when the provider is not configured, so the controller can answer with a
   * regular HTTP error.
   */
  async *chat(
    user: AuthenticatedUser,
    providerId: AiProviderId,
    turns: ChatTurn[],
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const configs = await this.providerConfigs();
    const provider = configs[providerId];
    if (!provider)
      throw new BadRequestException('Proveedor de IA no soportado');
    if (!provider.apiKey)
      throw new ServiceUnavailableException(
        `${AI_PROVIDERS[providerId].name} no está configurado. Un administrador debe registrar la clave en Configuración → Inteligencia artificial.`,
      );
    const context = userContextMessage(await this.userContext(user));

    switch (providerId) {
      case 'ANTHROPIC':
        yield* this.streamClaude(provider, context, turns, signal);
        return;
      case 'OPENAI':
        yield* this.streamOpenAi(provider, context, turns, signal);
        return;
      case 'GEMINI':
        yield* this.streamGemini(provider, context, turns, signal);
        return;
    }
  }

  private async *streamClaude(
    provider: ProviderConfig,
    context: string,
    turns: ChatTurn[],
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const client = new Anthropic({ apiKey: provider.apiKey });
    const withFallback = CLAUDE_FALLBACK_MODELS.has(provider.model);
    const stream = client.beta.messages.stream(
      {
        model: provider.model,
        max_tokens: 16000,
        system: [
          { type: 'text', text: SGA_SYSTEM_PROMPT },
          { type: 'text', text: context },
        ],
        messages: turns.map((turn) => ({
          role: turn.role,
          content: turn.content,
        })),
        output_config: { effort: 'medium' },
        ...(withFallback
          ? {
              betas: ['server-side-fallback-2026-07-01'],
              fallbacks: 'default' as const,
            }
          : {}),
      },
      { signal },
    );
    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield event.delta.text;
      }
    }
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') {
      yield '\n\n_No puedo ayudar con esta solicitud._';
    } else if (message.stop_reason === 'max_tokens') {
      yield '\n\n_(Respuesta truncada por longitud.)_';
    }
  }

  private async *streamOpenAi(
    provider: ProviderConfig,
    context: string,
    turns: ChatTurn[],
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const client = new OpenAI({ apiKey: provider.apiKey });
    const stream = await client.responses.create(
      {
        model: provider.model,
        instructions: `${SGA_SYSTEM_PROMPT}\n\n${context}`,
        input: turns.map((turn) => ({
          role: turn.role,
          content: turn.content,
        })),
        stream: true,
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') yield event.delta;
    }
  }

  private async *streamGemini(
    provider: ProviderConfig,
    context: string,
    turns: ChatTurn[],
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const client = new GoogleGenAI({ apiKey: provider.apiKey });
    const stream = await client.models.generateContentStream({
      model: provider.model,
      contents: turns.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      })),
      config: {
        systemInstruction: `${SGA_SYSTEM_PROMPT}\n\n${context}`,
        abortSignal: signal,
      },
    });
    for await (const chunk of stream) {
      if (chunk.text) yield chunk.text;
    }
  }

  /** Human readable message for provider errors (never leaks keys). */
  describeError(providerId: AiProviderId, error: unknown): string {
    const name = AI_PROVIDERS[providerId]?.name ?? 'El proveedor';
    if (error instanceof Anthropic.AuthenticationError)
      return `La clave de ${name} no es válida.`;
    if (error instanceof Anthropic.RateLimitError)
      return `${name} alcanzó su límite de uso. Intenta en unos minutos.`;
    if (error instanceof Anthropic.APIError)
      return `${name} respondió con un error (${error.status ?? 'red'}).`;
    if (error instanceof OpenAI.AuthenticationError)
      return `La clave de ${name} no es válida.`;
    if (error instanceof OpenAI.RateLimitError)
      return `${name} alcanzó su límite de uso. Intenta en unos minutos.`;
    if (error instanceof OpenAI.APIError)
      return `${name} respondió con un error (${error.status ?? 'red'}).`;
    if (error instanceof GeminiApiError) {
      if (
        error.message.includes('API_KEY_INVALID') ||
        error.message.includes('API key not valid') ||
        error.status === 401 ||
        error.status === 403
      )
        return `La clave de ${name} no es válida.`;
      if (error.status === 429)
        return `${name} alcanzó su límite de uso. Intenta en unos minutos.`;
      return `${name} respondió con un error (${error.status}).`;
    }
    this.logger.warn(
      `AI provider ${providerId} failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    );
    return `No fue posible obtener respuesta de ${name}.`;
  }
}
