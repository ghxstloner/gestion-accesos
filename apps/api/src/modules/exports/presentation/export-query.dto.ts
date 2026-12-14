import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * Query DTOs for the Excel exports. Each mirrors the filters accepted by the
 * corresponding list endpoint (minus pagination: exports return every matching
 * row up to EXPORT_MAX_ROWS).
 */

export class ExportRequestsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() companyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() createdByUserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() requestTypeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
}

export class ExportCredentialsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() credentialType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() requestId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subjectUserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() cardCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() credentialNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  /**
   * Extra narrowing used by the issuance page's company filter. Applied on
   * top of the caller's company scope, so it can never widen visibility.
   */
  @ApiPropertyOptional() @IsOptional() @IsString() companyId?: string;
}

export class ExportCustodyQueryDto {
  @ApiPropertyOptional({ enum: ['ACTIVE', 'RETURNED', 'OVERDUE'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'RETURNED', 'OVERDUE'])
  status?: 'ACTIVE' | 'RETURNED' | 'OVERDUE';

  @ApiPropertyOptional() @IsOptional() @IsString() subjectUserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
}

export class ExportCompaniesQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

export class ExportUsersQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() companyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  /** Backend role code (SYSTEM_ADMIN, COMPANY_ADMIN, …). */
  @ApiPropertyOptional() @IsOptional() @IsString() role?: string;
}

export class ExportAuditQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() to?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() actorUserId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() actorCompanyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() action?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() aggregateType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() aggregateId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() correlationId?: string;

  @ApiPropertyOptional({ enum: ['SUCCESS', 'FAILURE'] })
  @IsOptional()
  @IsIn(['SUCCESS', 'FAILURE'])
  result?: 'SUCCESS' | 'FAILURE';
}

export class ExportAlertsQueryDto {
  @ApiPropertyOptional({
    enum: ['CREDENTIAL', 'CUSTODY', 'WORKFLOW', 'REVIEW', 'JOB'],
  })
  @IsOptional()
  @IsIn(['CREDENTIAL', 'CUSTODY', 'WORKFLOW', 'REVIEW', 'JOB'])
  scope?: 'CREDENTIAL' | 'CUSTODY' | 'WORKFLOW' | 'REVIEW' | 'JOB';

  @ApiPropertyOptional({ enum: ['INFO', 'WARN', 'CRITICAL'] })
  @IsOptional()
  @IsIn(['INFO', 'WARN', 'CRITICAL'])
  severity?: 'INFO' | 'WARN' | 'CRITICAL';

  @ApiPropertyOptional({ enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] })
  @IsOptional()
  @IsIn(['OPEN', 'ACKNOWLEDGED', 'RESOLVED'])
  status?: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
}

export class ExportReviewsQueryDto {
  /** Backend request status; defaults to every status of the review inbox. */
  @ApiPropertyOptional() @IsOptional() @IsString() requestStatus?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() requestTypeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taskStatus?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taskType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedRoleCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedToUserId?: string;
}
