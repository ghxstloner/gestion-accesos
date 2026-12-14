import { Module } from '@nestjs/common';
import { RequestsModule } from '../requests/requests.module';
import { DocumentsModule } from '../documents/documents.module';
import { OfficialFormService } from './application/official-form.service';
import { OfficialFormsController } from './presentation/official-forms.controller';

/**
 * Official Tocumen paper forms generated from SGA data
 * (GET /requests/:id/official-form.pdf).
 */
@Module({
  imports: [RequestsModule, DocumentsModule],
  controllers: [OfficialFormsController],
  providers: [OfficialFormService],
})
export class OfficialFormsModule {}
