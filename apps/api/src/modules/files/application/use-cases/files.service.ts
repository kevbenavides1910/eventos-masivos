import { Inject, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  documentConfirmSchema,
  OfficerStatus,
  Permission,
  REQUIRED_OFFICER_DOCUMENTS,
} from '@eventos-alfa/shared';
import type { z } from 'zod';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import type { AuthUser } from '../../../../common/types/auth-user';
import { IStorageAdapter, STORAGE_ADAPTER } from '../ports/storage.port';
import type { PresignUploadInput } from './files.types';

type DocumentConfirm = z.infer<typeof documentConfirmSchema>;

@Injectable()
export class FilesService {
  constructor(
    @Inject(STORAGE_ADAPTER) private readonly storage: IStorageAdapter,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async presign(user: AuthUser, input: PresignUploadInput) {
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${user.organizationId}/${input.folder}/${randomUUID()}-${safeName}`;
    return this.storage.createPresignedUpload({
      key,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
  }

  async confirmDocument(user: AuthUser, officerId: string, input: DocumentConfirm) {
    const officer = await this.prisma.officerProfile.findFirst({
      where: {
        id: officerId,
        organizationId: user.organizationId,
        deletedAt: null,
      },
    });
    if (!officer) {
      throw new NotFoundException({
        code: 'OFFICER_NOT_FOUND',
        message: 'Oficial no encontrado',
      });
    }
    const canWrite =
      officer.userId === user.id || user.permissions.includes(Permission.OFFICERS_WRITE);
    if (!canWrite) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'No autorizado para confirmar documentos',
      });
    }

    const document = await this.prisma.$transaction(async (tx) => {
      await tx.officerDocument.updateMany({
        where: { officerId, type: input.type, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return tx.officerDocument.create({
        data: {
          officerId,
          type: input.type,
          r2Key: input.r2Key,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        },
      });
    });

    if (input.type === 'PROFILE_PHOTO') {
      await this.prisma.officerProfile.update({
        where: { id: officerId },
        data: { profilePhotoKey: input.r2Key },
      });
    }

    if (officer.status === OfficerStatus.PENDING) {
      const docs = await this.prisma.officerDocument.findMany({
        where: { officerId, deletedAt: null },
        select: { type: true },
      });
      const uploaded = new Set(docs.map((d) => d.type));
      const complete = REQUIRED_OFFICER_DOCUMENTS.every((type) => uploaded.has(type));
      if (complete) {
        await this.prisma.$transaction([
          this.prisma.officerProfile.update({
            where: { id: officerId },
            data: { status: OfficerStatus.UNDER_REVIEW },
          }),
          this.prisma.officerStatusHistory.create({
            data: {
              officerId,
              fromStatus: OfficerStatus.PENDING,
              toStatus: OfficerStatus.UNDER_REVIEW,
              reason: 'Documentación obligatoria completa',
              changedById: user.id,
            },
          }),
        ]);
      }
    }

    return document;
  }

  async getDownloadUrl(user: AuthUser, documentId: string) {
    const doc = await this.prisma.officerDocument.findFirst({
      where: { id: documentId, deletedAt: null },
      include: { officer: true },
    });
    if (!doc || doc.officer.organizationId !== user.organizationId) {
      throw new NotFoundException({
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Documento no encontrado',
      });
    }
    const canRead =
      doc.officer.userId === user.id ||
      user.permissions.includes(Permission.OFFICERS_READ) ||
      user.permissions.includes(Permission.OFFICERS_REVIEW);
    if (!canRead) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'No autorizado para ver este documento',
      });
    }
    return this.storage.createPresignedDownload({ key: doc.r2Key });
  }

  async verifyDocument(user: AuthUser, documentId: string, verified: boolean) {
    if (
      !user.permissions.includes(Permission.OFFICERS_REVIEW) &&
      !user.permissions.includes(Permission.OFFICERS_WRITE)
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'No autorizado para verificar documentos',
      });
    }
    const doc = await this.prisma.officerDocument.findFirst({
      where: { id: documentId, deletedAt: null },
      include: { officer: true },
    });
    if (!doc || doc.officer.organizationId !== user.organizationId) {
      throw new NotFoundException({
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Documento no encontrado',
      });
    }
    const updated = await this.prisma.officerDocument.update({
      where: { id: documentId },
      data: { verifiedAt: verified ? new Date() : null },
    });
    await this.audit.log({
      organizationId: user.organizationId,
      actorId: user.id,
      entityType: 'OfficerDocument',
      entityId: documentId,
      action: verified ? 'VERIFY_DOCUMENT' : 'UNVERIFY_DOCUMENT',
      after: { type: doc.type, verifiedAt: updated.verifiedAt },
    });
    return updated;
  }
}
