import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { OfficialFormService } from '../application/official-form.service';

@ApiTags('requests')
@Controller('requests')
export class OfficialFormsController {
  constructor(private readonly officialForms: OfficialFormService) {}

  @Get(':id/official-form.pdf')
  @ApiProduces('application/pdf')
  @ApiOperation({
    summary:
      'Export the official Tocumen form (Autorización de Solicitud Único de Carnés y Permisos) filled with the request data',
  })
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { filename, bytes } = await this.officialForms.generate(actor, id);
    const asciiName = filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    // Lets the web app (different origin in dev) read the suggested filename.
    response.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    response.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(Buffer.from(bytes));
  }
}
