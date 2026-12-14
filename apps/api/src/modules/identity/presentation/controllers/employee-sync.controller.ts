import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  EmployeeSyncService,
  type EmployeeSyncStatus,
  type EmployeeSyncSummary,
} from '../../application/employee-sync.service';
import { CurrentUser } from '../../../../common/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../../../common/presentation/decorators/authenticated-user';
import { RequirePermissions } from '../../../../common/presentation/decorators/permissions.decorator';
import { ForbiddenError } from '../../../../common/domain/errors/domain-error';

/**
 * HR (Flow) collaborator sync. `users.manage` is also held by company
 * admins, so the endpoints additionally require the SYSTEM_ADMIN role — the
 * same audience as the AITSA company sync (`companies.manage`).
 */
@ApiTags('Users')
@Controller('users/sync-employees')
export class EmployeeSyncController {
  constructor(private readonly employeeSync: EmployeeSyncService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users.manage')
  @ApiOperation({
    summary: 'Synchronise AITSA collaborators from the HR system (Flow)',
  })
  async sync(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EmployeeSyncSummary> {
    ensureSystemAdmin(actor);
    return this.employeeSync.sync({
      trigger: 'manual',
      actorUserId: actor.userId,
    });
  }

  @Get('status')
  @RequirePermissions('users.manage')
  @ApiOperation({ summary: 'Configuration and last run of the HR sync' })
  @ApiQuery({
    name: 'check',
    required: false,
    description: 'true = also test the connection (GET /integration/me)',
  })
  async status(
    @CurrentUser() actor: AuthenticatedUser,
    @Query('check') check?: string,
  ): Promise<EmployeeSyncStatus> {
    ensureSystemAdmin(actor);
    return this.employeeSync.status({ check: check === 'true' });
  }
}

function ensureSystemAdmin(actor: AuthenticatedUser): void {
  if (!actor.roles.includes('SYSTEM_ADMIN')) {
    throw new ForbiddenError(
      'Solo el administrador del sistema puede sincronizar colaboradores',
    );
  }
}
