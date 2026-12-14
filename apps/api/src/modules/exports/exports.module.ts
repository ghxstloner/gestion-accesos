import { Module } from '@nestjs/common';
import { RequestsModule } from '../requests/requests.module';
import { CredentialsModule } from '../credentials/credentials.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { IdentityModule } from '../identity/identity.module';
import { AuditModule } from '../audit/audit.module';
import { AlertsModule } from '../alerts/alerts.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { ExcelExportService } from './application/excel-export.service';
import { ExportDataService } from './application/export-data.service';
import { ExportsController } from './presentation/exports.controller';

/** Excel (.xlsx) exports for every main list (`/exports/*.xlsx`). */
@Module({
  imports: [
    RequestsModule,
    CredentialsModule,
    OrganizationsModule,
    IdentityModule,
    AuditModule,
    AlertsModule,
    ReviewsModule,
  ],
  controllers: [ExportsController],
  providers: [ExcelExportService, ExportDataService],
  exports: [ExcelExportService],
})
export class ExportsModule {}
