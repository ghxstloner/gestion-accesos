import { Injectable } from '@nestjs/common';
import type { DocumentType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../common/infrastructure/prisma/prisma.service';
import { BusinessRuleError } from '../../../../../common/domain/errors/domain-error';
import type {
  EmployeeUserStorePort,
  NewSyncedUser,
  SyncAuditEntry,
  SyncedUserPatch,
  SyncedUserRow,
} from '../../../domain/repositories/employee-user-store.port';

const SYNCED_USER_SELECT = {
  id: true,
  documentType: true,
  documentNumber: true,
  normalizedDocumentNumber: true,
  firstName: true,
  lastName: true,
  companyId: true,
  employeeNumber: true,
  position: true,
  department: true,
  status: true,
  externalSource: true,
  externalEmployeeId: true,
} as const;

@Injectable()
export class EmployeeUserPrismaStore implements EmployeeUserStorePort {
  constructor(private readonly prisma: PrismaService) {}

  findCompanyById(id: string) {
    return this.prisma.company.findUnique({
      where: { id },
      select: { id: true, legalName: true },
    });
  }

  findCompanyByTaxIdentifier(taxIdentifier: string) {
    return this.prisma.company.findUnique({
      where: { taxIdentifier },
      select: { id: true, legalName: true },
    });
  }

  findByExternalId(
    source: string,
    externalEmployeeId: string,
  ): Promise<SyncedUserRow | null> {
    return this.prisma.user.findUnique({
      where: {
        externalSource_externalEmployeeId: {
          externalSource: source,
          externalEmployeeId,
        },
      },
      select: SYNCED_USER_SELECT,
    });
  }

  findByDocument(
    normalizedDocumentNumber: string,
    documentTypes: DocumentType[],
  ): Promise<SyncedUserRow[]> {
    return this.prisma.user.findMany({
      where: {
        normalizedDocumentNumber,
        documentType: { in: documentTypes },
      },
      select: SYNCED_USER_SELECT,
    });
  }

  async create(input: NewSyncedUser, syncedAt: Date): Promise<SyncedUserRow> {
    const role = await this.prisma.role.findUnique({
      where: { code: input.roleCode },
      select: { id: true },
    });
    if (!role) {
      throw new BusinessRuleError(
        `Role ${input.roleCode} does not exist (run the seed)`,
      );
    }
    // No AuthIdentity row: the user cannot sign in until an administrator
    // issues a temporary password (POST /users/:id/reset-password).
    return this.prisma.user.create({
      data: {
        documentType: input.documentType,
        documentNumber: input.documentNumber,
        normalizedDocumentNumber: input.normalizedDocumentNumber,
        firstName: input.firstName,
        lastName: input.lastName,
        companyId: input.companyId,
        employeeNumber: input.employeeNumber,
        position: input.position,
        department: input.department,
        externalSource: input.externalSource,
        externalEmployeeId: input.externalEmployeeId,
        externalSyncedAt: syncedAt,
        createdBy: input.createdBy,
        status: 'ACTIVE',
        userRoles: { create: { roleId: role.id } },
      },
      select: SYNCED_USER_SELECT,
    });
  }

  async update(
    id: string,
    patch: SyncedUserPatch,
    syncedAt: Date,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { ...patch, externalSyncedAt: syncedAt },
    });
  }

  async deactivate(id: string, syncedAt: Date): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: 'INACTIVE', externalSyncedAt: syncedAt },
      }),
      this.prisma.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: syncedAt },
      }),
    ]);
  }

  async recordAudit(entry: SyncAuditEntry): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        actorUserId: entry.actorUserId,
        action: entry.action,
        aggregateType: entry.aggregateType,
        aggregateId: entry.aggregateId,
        previousData: (entry.previousData ?? undefined) as
          Prisma.InputJsonValue | undefined,
        newData: (entry.newData ?? undefined) as
          Prisma.InputJsonValue | undefined,
        metadata: (entry.metadata ?? undefined) as
          Prisma.InputJsonValue | undefined,
      },
    });
  }

  findLatestAudit(actions: string[]) {
    return this.prisma.auditEvent.findFirst({
      where: { action: { in: actions } },
      orderBy: { occurredAt: 'desc' },
      select: { action: true, occurredAt: true, metadata: true },
    });
  }
}
