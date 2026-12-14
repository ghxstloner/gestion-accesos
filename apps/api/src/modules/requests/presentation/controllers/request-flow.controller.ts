import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { CurrentUser } from '../../../../common/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../../../common/presentation/decorators/authenticated-user';
import { RequestService } from '../../application/request.service';
import { RequestFlowService } from '../../application/request-flow.service';
import {
  EXAM_STATUSES,
  INTAKE_CHANNELS,
} from '../../domain/request-flow.policy';

export class SetIntakeChannelDto {
  @ApiProperty({ enum: INTAKE_CHANNELS })
  @IsIn(INTAKE_CHANNELS)
  intakeChannel!: string;
}

export class SetEscortDto {
  @ApiPropertyOptional({
    description:
      'Usuario SGA del escolta (recibe la notificación de aprobación)',
  })
  @IsOptional()
  @IsUUID()
  escortUserId?: string | null;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  escortName!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  escortIdentification!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  escortPhone?: string | null;
}

export class RecordExamDto {
  @ApiProperty({ enum: EXAM_STATUSES })
  @IsIn(EXAM_STATUSES)
  result!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/** Flujos A–D: canal de recepción, exámenes y escolta de cada solicitud. */
@ApiTags('requests')
@Controller('requests')
export class RequestFlowController {
  constructor(
    private readonly requests: RequestService,
    private readonly flow: RequestFlowService,
  ) {}

  @Get(':id/flow')
  @ApiOperation({ summary: 'Flujo (A–D), etapas y datos propios del flujo' })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const req = await this.requests.getById(actor, id);
    return this.flow.view(req);
  }

  @Put(':id/flow/intake-channel')
  @ApiOperation({ summary: 'Canal de recepción: portal o Mesa de Servicios' })
  async setIntakeChannel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetIntakeChannelDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const req = await this.requests.getById(actor, id);
    await this.flow.setIntakeChannel(actor, req, dto.intakeChannel);
    return this.flow.view(req);
  }

  @Put(':id/flow/escort')
  @ApiOperation({ summary: 'Escolta interno del permiso temporal (Flujo D)' })
  async setEscort(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetEscortDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const req = await this.requests.getById(actor, id);
    await this.flow.setEscort(actor, req, dto);
    return this.flow.view(req);
  }

  @Post(':id/flow/exam')
  @ApiOperation({
    summary: 'Resultado de los exámenes (lo registra el Receptor)',
  })
  async recordExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordExamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const req = await this.requests.getById(actor, id);
    await this.flow.recordExam(actor, req, dto);
    return this.flow.view(req);
  }
}
