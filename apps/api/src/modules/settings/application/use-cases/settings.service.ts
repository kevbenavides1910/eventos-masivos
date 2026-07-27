import { Injectable, NotFoundException } from '@nestjs/common';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  emailSettingsSchema,
  type EmailSettingsInput,
  type NotificationChannel,
  type NotificationType,
} from '@eventos-alfa/shared';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../../../infrastructure/audit/audit.service';
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';

export type OrgEmailSettings = EmailSettingsInput & {
  smtpPasswordSet?: boolean;
  resendApiKeySet?: boolean;
};

type OrgSettingsJson = {
  email?: Partial<EmailSettingsInput>;
};

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async ensureDefaultTemplates(organizationId: string) {
    for (const tpl of DEFAULT_MESSAGE_TEMPLATES) {
      await this.prisma.messageTemplate.upsert({
        where: {
          organizationId_code_channel: {
            organizationId,
            code: tpl.code,
            channel: tpl.channel,
          },
        },
        update: {},
        create: {
          organizationId,
          code: tpl.code,
          channel: tpl.channel,
          name: tpl.name,
          subject: tpl.subject,
          body: tpl.body,
        },
      });
    }
  }

  async getEmailSettings(organizationId: string): Promise<OrgEmailSettings> {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    });
    if (!org) {
      throw new NotFoundException({ code: 'ORG_NOT_FOUND', message: 'Organización no encontrada' });
    }
    const settings = (org.settings ?? {}) as OrgSettingsJson;
    const email = settings.email ?? {};
    const parsed = emailSettingsSchema.partial().safeParse({
      provider: email.provider ?? 'log',
      fromName: email.fromName ?? org.name,
      fromEmail: email.fromEmail ?? 'noreply@example.com',
      smtpHost: email.smtpHost ?? null,
      smtpPort: email.smtpPort ?? 465,
      smtpSecure: email.smtpSecure ?? true,
      smtpUser: email.smtpUser ?? null,
      smtpPassword: email.smtpPassword ?? null,
      resendApiKey: email.resendApiKey ?? null,
    });
    const data = parsed.success
      ? parsed.data
      : {
          provider: 'log' as const,
          fromName: org.name,
          fromEmail: 'noreply@example.com',
        };

    return {
      provider: data.provider ?? 'log',
      fromName: data.fromName ?? org.name,
      fromEmail: data.fromEmail ?? 'noreply@example.com',
      smtpHost: data.smtpHost ?? null,
      smtpPort: data.smtpPort ?? 465,
      smtpSecure: data.smtpSecure ?? true,
      smtpUser: data.smtpUser ?? null,
      smtpPassword: null,
      resendApiKey: null,
      smtpPasswordSet: Boolean(email.smtpPassword),
      resendApiKeySet: Boolean(email.resendApiKey),
    };
  }

  /** Full secrets for sending (internal). */
  async getEmailSettingsForSend(organizationId: string): Promise<EmailSettingsInput> {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    });
    if (!org) {
      throw new NotFoundException({ code: 'ORG_NOT_FOUND', message: 'Organización no encontrada' });
    }
    const settings = (org.settings ?? {}) as OrgSettingsJson;
    const email = settings.email ?? {};
    return emailSettingsSchema.parse({
      provider: email.provider ?? 'log',
      fromName: email.fromName ?? org.name,
      fromEmail:
        email.fromEmail ??
        (process.env.RESEND_FROM?.match(/<([^>]+)>/)?.[1] || 'noreply@example.com'),
      smtpHost: email.smtpHost ?? null,
      smtpPort: email.smtpPort ?? 465,
      smtpSecure: email.smtpSecure ?? true,
      smtpUser: email.smtpUser ?? null,
      smtpPassword: email.smtpPassword ?? null,
      resendApiKey: email.resendApiKey ?? process.env.RESEND_API_KEY ?? null,
    });
  }

  async updateEmailSettings(
    organizationId: string,
    actorId: string,
    input: EmailSettingsInput,
  ) {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    });
    if (!org) {
      throw new NotFoundException({ code: 'ORG_NOT_FOUND', message: 'Organización no encontrada' });
    }

    const current = ((org.settings ?? {}) as OrgSettingsJson).email ?? {};
    const next: EmailSettingsInput = {
      ...input,
      smtpPassword:
        input.smtpPassword && input.smtpPassword.trim().length > 0
          ? input.smtpPassword
          : (current.smtpPassword ?? null),
      resendApiKey:
        input.resendApiKey && input.resendApiKey.trim().length > 0
          ? input.resendApiKey
          : (current.resendApiKey ?? null),
    };

    const settings: OrgSettingsJson = {
      ...((org.settings ?? {}) as OrgSettingsJson),
      email: next,
    };

    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { settings: settings as Prisma.InputJsonValue },
    });

    await this.audit.log({
      organizationId,
      actorId,
      entityType: 'Organization',
      entityId: organizationId,
      action: 'UPDATE_EMAIL_SETTINGS',
      after: {
        provider: next.provider,
        fromEmail: next.fromEmail,
        smtpHost: next.smtpHost,
      },
    });

    return this.getEmailSettings(organizationId);
  }

  async listTemplates(organizationId: string) {
    await this.ensureDefaultTemplates(organizationId);
    return this.prisma.messageTemplate.findMany({
      where: { organizationId },
      orderBy: [{ channel: 'asc' }, { code: 'asc' }],
    });
  }

  async updateTemplate(
    organizationId: string,
    actorId: string,
    id: string,
    input: { name?: string; subject?: string | null; body?: string; isActive?: boolean },
  ) {
    const existing = await this.prisma.messageTemplate.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'TEMPLATE_NOT_FOUND',
        message: 'Plantilla no encontrada',
      });
    }
    const updated = await this.prisma.messageTemplate.update({
      where: { id },
      data: {
        name: input.name,
        subject: input.subject === undefined ? undefined : input.subject,
        body: input.body,
        isActive: input.isActive,
      },
    });
    await this.audit.log({
      organizationId,
      actorId,
      entityType: 'MessageTemplate',
      entityId: id,
      action: 'UPDATE_TEMPLATE',
      after: { code: updated.code, channel: updated.channel },
    });
    return updated;
  }

  async resolveTemplate(
    organizationId: string,
    code: NotificationType,
    channel: NotificationChannel = 'EMAIL' as NotificationChannel,
  ) {
    await this.ensureDefaultTemplates(organizationId);
    return this.prisma.messageTemplate.findUnique({
      where: {
        organizationId_code_channel: { organizationId, code, channel },
      },
    });
  }

  async softDeleteOrganization(organizationId: string, actorId: string) {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    });
    if (!org) {
      throw new NotFoundException({
        code: 'ORG_NOT_FOUND',
        message: 'Organización no encontrada',
      });
    }
    const updated = await this.prisma.organization.update({
      where: { id: organizationId },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      organizationId,
      actorId,
      entityType: 'Organization',
      entityId: organizationId,
      action: 'SOFT_DELETE',
      before: { name: org.name, slug: org.slug },
      after: { deletedAt: updated.deletedAt },
    });
    return { id: updated.id, deletedAt: updated.deletedAt };
  }
}
