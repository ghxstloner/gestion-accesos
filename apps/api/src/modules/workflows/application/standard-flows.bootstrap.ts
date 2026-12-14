import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service';
import { WorkflowVersion } from '../domain/entities/workflow-definition.entity';
import { GraphValidator } from '../domain/graph-validator';
import { STANDARD_FLOWS } from '../domain/standard-flows';

/**
 * Makes sure every request type runs on a published workflow (Flujos A–D).
 *
 * Only acts for a request type that has NO published definition, so a flow
 * edited and published by an administrator in the editor is never replaced.
 * Runs at start-up because production databases are never re-seeded.
 */
@Injectable()
export class StandardFlowsBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger(StandardFlowsBootstrap.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    try {
      await this.ensurePublished();
    } catch (err) {
      this.logger.error(
        `Could not ensure standard workflows: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async ensurePublished(): Promise<string[]> {
    const created: string[] = [];
    const admin = await this.prisma.user.findFirst({
      where: {
        status: 'ACTIVE',
        userRoles: { some: { role: { code: 'SYSTEM_ADMIN' } } },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!admin) {
      this.logger.warn(
        'No active SYSTEM_ADMIN user; standard workflows not ensured.',
      );
      return created;
    }
    for (const flow of STANDARD_FLOWS) {
      const published = await this.prisma.workflowVersion.findFirst({
        where: {
          status: 'PUBLISHED',
          workflowDefinition: {
            requestType: flow.requestType,
            status: 'PUBLISHED',
          },
        },
        select: { id: true },
      });
      if (published) continue;

      const result = GraphValidator.validate(flow.graph);
      if (!result.valid) {
        this.logger.error(
          `Standard flow ${flow.key} is invalid: ${result.errors.join('; ')}`,
        );
        continue;
      }
      const checksum = WorkflowVersion.computeChecksum(flow.graph);
      const now = new Date();
      await this.prisma.$transaction(async (tx) => {
        const def = await tx.workflowDefinition.upsert({
          where: { key: flow.key },
          update: {
            name: flow.name,
            description: flow.description,
            requestType: flow.requestType,
            status: 'PUBLISHED',
          },
          create: {
            key: flow.key,
            name: flow.name,
            description: flow.description,
            requestType: flow.requestType,
            status: 'PUBLISHED',
            createdByUserId: admin.id,
          },
        });
        const last = await tx.workflowVersion.findFirst({
          where: { workflowDefinitionId: def.id },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        });
        await tx.workflowVersion.create({
          data: {
            workflowDefinitionId: def.id,
            versionNumber: (last?.versionNumber ?? 0) + 1,
            status: 'PUBLISHED',
            schemaVersion: flow.graph.schemaVersion,
            definitionJson: flow.graph as unknown as Prisma.InputJsonValue,
            checksum,
            createdByUserId: admin.id,
            publishedByUserId: admin.id,
            publishedAt: now,
          },
        });
      });
      created.push(flow.key);
      this.logger.log(
        `Published standard workflow ${flow.key} for ${flow.requestType}.`,
      );
    }
    return created;
  }
}
