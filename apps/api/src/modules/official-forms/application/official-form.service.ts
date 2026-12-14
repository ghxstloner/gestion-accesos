import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service';
import { NotFoundError } from '../../../common/domain/errors/domain-error';
import type { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { RequestService } from '../../requests/application/request.service';
import {
  FILE_STORAGE,
  type FileStoragePort,
} from '../../documents/domain/file-storage.port';
import {
  buildOfficialFormPlan,
  type OfficialFormData,
  type OfficialFormImage,
} from '../domain/official-form.mapping';
import { renderOfficialFormPdf } from './official-form-pdf.renderer';

export const OFFICIAL_FORM_TEMPLATE = 'tocumen-solicitud-unica.pdf';

/** Images larger than this are skipped (keeps the PDF and memory bounded). */
const MAX_EMBED_IMAGE_BYTES = 8 * 1024 * 1024;

const ID_DOCUMENT_TYPE_CODE = 'CEDULA';

function imageFormat(
  mimeType: string | null | undefined,
): 'png' | 'jpg' | null {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg';
  return null; // PDF / WEBP copies cannot be embedded as images
}

function personName(user: {
  firstName: string;
  middleName: string | null;
  lastName: string;
  secondLastName: string | null;
}): string {
  return [user.firstName, user.middleName, user.lastName, user.secondLastName]
    .filter(Boolean)
    .join(' ');
}

/**
 * Generates the official Tocumen access-request form (PDF) for an SGA request.
 */
@Injectable()
export class OfficialFormService {
  private readonly logger = new Logger(OfficialFormService.name);
  private templateCache: Uint8Array | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly requestService: RequestService,
    private readonly config: ConfigService,
    @Inject(FILE_STORAGE) private readonly storage: FileStoragePort,
  ) {}

  async generate(
    actor: AuthenticatedUser,
    requestId: string,
  ): Promise<{ filename: string; bytes: Uint8Array }> {
    // Same read rules as GET /requests/:id (404 / company scope).
    await this.requestService.getById(actor, requestId);

    const data = await this.loadFormData(requestId);
    const plan = buildOfficialFormPlan(data);
    const template = await this.loadTemplate();
    const bytes = await renderOfficialFormPdf(template, plan, {
      title: data.requestNumber ? `Solicitud ${data.requestNumber}` : undefined,
    });
    const filename = `Solicitud-${(data.requestNumber ?? requestId.slice(0, 8)).replace(/[^\w.-]+/g, '_')}.pdf`;
    return { filename, bytes };
  }

  async loadFormData(requestId: string): Promise<OfficialFormData> {
    const row = await this.prisma.request.findUnique({
      where: { id: requestId },
      select: {
        requestNumber: true,
        reason: true,
        serviceCompanyName: true,
        validFrom: true,
        validUntil: true,
        scheduleFrom: true,
        scheduleUntil: true,
        submittedAt: true,
        createdAt: true,
        requestType: { select: { code: true } },
        company: {
          select: { legalName: true, tradeName: true, logoUrl: true },
        },
        authorizedSigner: {
          select: {
            signerUser: {
              select: {
                firstName: true,
                middleName: true,
                lastName: true,
                secondLastName: true,
              },
            },
          },
        },
        participants: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            role: true,
            participantUserId: true,
            fullNameSnapshot: true,
            identificationSnapshot: true,
            positionSnapshot: true,
            participantUser: {
              select: {
                firstName: true,
                middleName: true,
                lastName: true,
                secondLastName: true,
                documentNumber: true,
                position: true,
              },
            },
          },
        },
        vehicles: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: { brand: true, model: true, plateNumber: true },
        },
        equipment: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            brand: true,
            equipmentType: true,
            serialNumber: true,
            quantity: true,
          },
        },
        accessPoints: { select: { accessPoint: { select: { code: true } } } },
        accessAreas: {
          select: {
            justification: true,
            accessArea: { select: { code: true } },
          },
        },
        documents: {
          where: { documentType: { code: ID_DOCUMENT_TYPE_CODE } },
          select: {
            subjectType: true,
            subjectId: true,
            currentVersionId: true,
            versions: {
              orderBy: { versionNumber: 'desc' },
              select: { id: true, storageKey: true, mimeType: true },
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundError('Request', requestId);

    // Primary participant first (its position is the zone-justification fallback).
    const participants = [...row.participants].sort(
      (a, b) => Number(a.role !== 'PRIMARY') - Number(b.role !== 'PRIMARY'),
    );

    const idCopyFor = async (
      participantUserId: string | null,
    ): Promise<OfficialFormImage | null> => {
      let doc = participantUserId
        ? row.documents.find(
            (d) =>
              d.subjectType === 'USER' && d.subjectId === participantUserId,
          )
        : undefined;
      // A single-person request may carry the ID copy at request level.
      if (!doc && participants.length === 1) {
        doc = row.documents.find((d) => d.subjectType === 'REQUEST');
      }
      if (!doc) return null;
      const version =
        doc.versions.find((v) => v.id === doc.currentVersionId) ??
        doc.versions[0];
      if (!version) return null;
      return this.readStoredImage(version.storageKey, version.mimeType);
    };

    const signer = row.authorizedSigner?.signerUser;
    return {
      requestNumber: row.requestNumber,
      requestTypeCode: row.requestType?.code ?? null,
      issueDate: row.submittedAt ?? row.createdAt,
      securityManagerName:
        this.config.get<string>('PDF_SECURITY_MANAGER_NAME')?.trim() ?? '',
      companyName: row.company.legalName || row.company.tradeName || '',
      authorizedSignerName: signer ? personName(signer) : null,
      reason: row.reason,
      serviceCompanyName: row.serviceCompanyName,
      validFrom: row.validFrom,
      validUntil: row.validUntil,
      scheduleFrom: row.scheduleFrom,
      scheduleUntil: row.scheduleUntil,
      accessPointCodes: row.accessPoints.map((p) => p.accessPoint.code),
      accessAreas: row.accessAreas.map((a) => ({
        code: a.accessArea.code,
        justification: a.justification,
      })),
      participants: await Promise.all(
        participants.map(async (p) => ({
          fullName:
            p.fullNameSnapshot ??
            (p.participantUser ? personName(p.participantUser) : ''),
          identification:
            p.identificationSnapshot ??
            p.participantUser?.documentNumber ??
            null,
          position: p.positionSnapshot ?? p.participantUser?.position ?? null,
          idCopy: await idCopyFor(p.participantUserId),
        })),
      ),
      vehicles: row.vehicles,
      equipment: row.equipment,
      companyLogo: await this.readCompanyLogo(row.company.logoUrl),
    };
  }

  private async readStoredImage(
    storageKey: string,
    mimeType: string,
  ): Promise<OfficialFormImage | null> {
    const format = imageFormat(mimeType);
    if (!format) return null;
    const location = this.storage.resolveReadLocation(storageKey);
    if (!location) return null;
    return this.readImageFile(location.path, format);
  }

  /**
   * Company logos uploaded through SGA branding (`/settings/logo/<file>`) are
   * read from local storage. External URLs are not fetched (no outbound
   * requests while generating documents).
   */
  private async readCompanyLogo(
    logoUrl: string | null,
  ): Promise<OfficialFormImage | null> {
    const match = /\/settings\/logo\/([a-f0-9-]+\.(png|jpg))$/i.exec(
      logoUrl ?? '',
    );
    if (!match) return null;
    const path = join(
      this.config.get<string>('STORAGE_PATH') ?? './storage',
      'branding',
      match[1],
    );
    return this.readImageFile(
      path,
      match[2].toLowerCase() === 'png' ? 'png' : 'jpg',
    );
  }

  private async readImageFile(
    path: string,
    format: 'png' | 'jpg',
  ): Promise<OfficialFormImage | null> {
    try {
      const bytes = await readFile(path);
      if (bytes.byteLength > MAX_EMBED_IMAGE_BYTES) return null;
      return { bytes: new Uint8Array(bytes), format };
    } catch (err) {
      this.logger.warn(
        `Official form: image not readable (${path}): ${(err as Error).message}`,
      );
      return null;
    }
  }

  private async loadTemplate(): Promise<Uint8Array> {
    if (this.templateCache) return this.templateCache;
    const path = resolveTemplatePath(OFFICIAL_FORM_TEMPLATE);
    this.templateCache = new Uint8Array(await readFile(path));
    return this.templateCache;
  }
}

/**
 * Templates live in `apps/api/assets/pdf-templates`. Production runs
 * `node dist/src/main.js` with cwd `apps/api`; the `__dirname` candidates cover
 * other working directories (src via ts-node/jest, dist after build).
 */
export function resolveTemplatePath(filename: string): string {
  const candidates = [
    resolve(process.cwd(), 'assets', 'pdf-templates', filename),
    resolve(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      'assets',
      'pdf-templates',
      filename,
    ),
    resolve(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      '..',
      'assets',
      'pdf-templates',
      filename,
    ),
  ];
  const found = candidates.find((c) => existsSync(c));
  if (!found) {
    throw new Error(`PDF template not found: ${filename}`);
  }
  return found;
}
