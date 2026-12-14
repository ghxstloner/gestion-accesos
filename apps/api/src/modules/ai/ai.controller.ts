import {
  Body,
  Controller,
  Get,
  HttpException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type { Request, Response } from 'express';
import { CurrentUser } from '../../common/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/presentation/decorators/authenticated-user';
import { AiService } from './ai.service';
import { AI_PROVIDER_IDS, type AiProviderId } from './ai.providers';

class ChatTurnDto {
  @IsIn(['user', 'assistant']) role!: 'user' | 'assistant';
  @IsString() @MinLength(1) @MaxLength(12000) content!: string;
}

class ChatRequestDto {
  @IsIn(AI_PROVIDER_IDS) provider!: AiProviderId;
  @ValidateNested({ each: true })
  @Type(() => ChatTurnDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  messages!: ChatTurnDto[];
}

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('providers')
  @ApiOperation({
    summary: 'List AI providers and whether they are configured',
  })
  providers() {
    return this.ai.providers();
  }

  @Post('chat')
  @ApiOperation({ summary: 'Chat with the SGA assistant (Server-Sent Events)' })
  async chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChatRequestDto,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    if (dto.messages[dto.messages.length - 1]?.role !== 'user') {
      response
        .status(400)
        .json({ message: 'El último mensaje debe ser del usuario' });
      return;
    }
    const abort = new AbortController();
    request.on('close', () => abort.abort());

    const iterator = this.ai.chat(
      user,
      dto.provider,
      dto.messages,
      abort.signal,
    );
    let first: IteratorResult<string, void>;
    try {
      first = await iterator.next();
    } catch (error) {
      if (error instanceof HttpException) {
        response.status(error.getStatus()).json({ message: error.message });
      } else {
        response
          .status(502)
          .json({ message: this.ai.describeError(dto.provider, error) });
      }
      return;
    }

    response.status(200);
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    // no-transform keeps the compression middleware from buffering the stream.
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();

    const send = (payload: object) =>
      response.write(`data: ${JSON.stringify(payload)}\n\n`);
    try {
      if (!first.done) send({ type: 'delta', text: first.value });
      while (true) {
        const next: IteratorResult<string, void> = await iterator.next();
        if (next.done) break;
        send({ type: 'delta', text: next.value });
      }
      send({ type: 'done' });
    } catch (error) {
      if (!abort.signal.aborted)
        send({
          type: 'error',
          message: this.ai.describeError(dto.provider, error),
        });
    } finally {
      response.end();
    }
  }
}
