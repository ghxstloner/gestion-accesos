import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { RequirePermissions } from '../../../common/presentation/decorators/permissions.decorator';
import { AuditService } from '../../audit/application/audit.service';
import {
  ExcelExportService,
  XLSX_CONTENT_TYPE,
} from '../application/excel-export.service';
import {
  ExportDataService,
  type ExportDataset,
} from '../application/export-data.service';
import {
  ExportAlertsQueryDto,
  ExportAuditQueryDto,
  ExportCompaniesQueryDto,
  ExportCredentialsQueryDto,
  ExportCustodyQueryDto,
  ExportRequestsQueryDto,
  ExportReviewsQueryDto,
  ExportUsersQueryDto,
} from './export-query.dto';

/**
 * Excel (.xlsx) exports of every main list. Each endpoint carries EXACTLY the
 * permission of the list endpoint it mirrors and gathers rows through the same
 * application service, so company scoping is identical to the on-screen list.
 * Exports are heavy scans: capped at 10 per minute per caller and audited.
 */
@ApiTags('exports')
@Controller('exports')
@Throttle({ medium: { ttl: 60_000, limit: 10 } })
export class ExportsController {
  constructor(
    private readonly data: ExportDataService,
    private readonly excel: ExcelExportService,
    private readonly audit: AuditService,
  ) {}

  /** Mirrors GET /requests (authenticated; scoped by role in RequestService). */
  @Get('requests.xlsx')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({
    summary: 'Export requests (with all related sheets) to Excel',
  })
  async requests(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportRequestsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'requests',
      { ...q },
      await this.data.requests(actor, q),
    );
  }

  /** Mirrors GET /credentials (`issuance.read`). */
  @Get('credentials.xlsx')
  @RequirePermissions('issuance.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export credentials / cards to Excel' })
  async credentials(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportCredentialsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'credentials',
      { ...q },
      await this.data.credentials(actor, q),
    );
  }

  /** Mirrors GET /custody (`issuance.read`). */
  @Get('custody.xlsx')
  @RequirePermissions('issuance.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export custody records to Excel' })
  async custody(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportCustodyQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'custody',
      { ...q },
      await this.data.custody(actor, q),
    );
  }

  /** Mirrors GET /companies (`companies.read`). */
  @Get('companies.xlsx')
  @RequirePermissions('companies.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({
    summary: 'Export companies (and authorized signers) to Excel',
  })
  async companies(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportCompaniesQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'companies',
      { ...q },
      await this.data.companies(actor, q),
    );
  }

  /** Mirrors GET /users (`users.read`). */
  @Get('users.xlsx')
  @RequirePermissions('users.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export users to Excel (no credentials/secrets)' })
  async users(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportUsersQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'users',
      { ...q },
      await this.data.users(actor, q),
    );
  }

  /** Mirrors GET /audit/query (`audit.read`). */
  @Get('audit.xlsx')
  @RequirePermissions('audit.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export the audit log to Excel' })
  async auditLog(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportAuditQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'audit',
      { ...q },
      await this.data.audit(actor, q),
    );
  }

  /** Mirrors GET /alerts (`alerts.read`). */
  @Get('alerts.xlsx')
  @RequirePermissions('alerts.read')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export operational alerts to Excel' })
  async alerts(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportAlertsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'alerts',
      { ...q },
      await this.data.alerts(actor, q),
    );
  }

  /** Mirrors GET /reviews (`requests.review`). */
  @Get('reviews.xlsx')
  @RequirePermissions('requests.review')
  @ApiProduces(XLSX_CONTENT_TYPE)
  @ApiOperation({
    summary: 'Export the review inbox and review tasks to Excel',
  })
  async reviews(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() q: ExportReviewsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    await this.send(
      actor,
      res,
      'reviews',
      { ...q },
      await this.data.reviews(actor, q),
    );
  }

  private async send(
    actor: AuthenticatedUser,
    res: Response,
    kind: string,
    rawFilters: Record<string, unknown>,
    dataset: ExportDataset,
  ): Promise<void> {
    const exportedAt = new Date();
    const workbook = this.excel.build(
      {
        title: dataset.title,
        exportedAt,
        exportedBy: await this.data.describeActor(actor),
        filters: dataset.filters,
        totalMatched: dataset.totalMatched,
        truncatedAt: dataset.truncatedAt,
      },
      dataset.sheets,
    );
    await this.audit.record({
      actorUserId: actor.userId,
      actorCompanyId: actor.companyId,
      action: `export.${kind}.xlsx`,
      aggregateType: 'export',
      correlationId: actor.correlationId ?? undefined,
      metadata: {
        filters: rawFilters,
        rows: dataset.sheets[0]?.rows.length ?? 0,
        truncated: dataset.truncatedAt !== null,
      },
    });
    await this.excel.send(
      res,
      workbook,
      this.excel.filename(dataset.fileBase, exportedAt),
    );
  }
}
