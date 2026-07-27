import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ALL_PERMISSIONS,
  DEFAULT_MESSAGE_TEMPLATES,
  OfficerStatus,
  ROLE_PERMISSIONS,
  SystemRole,
  UniformType,
  EventStatus,
} from '@eventos-alfa/shared';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

/** Load .env without adding dotenv dependency (Windows-friendly monorepo paths). */
function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(resolve(__dirname, '../.env'));
loadEnvFile(resolve(__dirname, '../../../.env'));

const prisma = new PrismaClient();

async function hash(password: string) {
  return argon2.hash(password, { type: argon2.argon2id });
}

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: 'eventos-alfa' },
    update: { name: 'Eventos Alfa' },
    create: {
      name: 'Eventos Alfa',
      slug: 'eventos-alfa',
      settings: {},
    },
  });

  for (const code of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: code },
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const permissionByCode = Object.fromEntries(allPermissions.map((p) => [p.code, p]));

  const roleDefs: Array<{ code: string; name: string }> = [
    { code: SystemRole.OFFICER, name: 'Oficial' },
    { code: SystemRole.RECRUITER, name: 'Reclutador' },
    { code: SystemRole.SUPERVISOR, name: 'Supervisor' },
    { code: SystemRole.ADMIN, name: 'Administrador' },
  ];

  const roles: Record<string, { id: string }> = {};
  for (const def of roleDefs) {
    const role = await prisma.role.upsert({
      where: { organizationId_code: { organizationId: org.id, code: def.code } },
      update: { name: def.name, isSystem: true },
      create: {
        organizationId: org.id,
        code: def.code,
        name: def.name,
        isSystem: true,
      },
    });
    roles[def.code] = role;

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const codes = ROLE_PERMISSIONS[def.code] ?? [];
    if (codes.length) {
      await prisma.rolePermission.createMany({
        data: codes.map((code) => ({
          roleId: role.id,
          permissionId: permissionByCode[code].id,
        })),
        skipDuplicates: true,
      });
    }
  }

  async function upsertUser(params: {
    email: string;
    password: string;
    fullName: string;
    role: string;
    phone?: string;
    verified?: boolean;
  }) {
    const passwordHash = await hash(params.password);
    const existing = await prisma.user.findFirst({
      where: { organizationId: org.id, email: params.email },
    });
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            passwordHash,
            fullName: params.fullName,
            phone: params.phone,
            emailVerifiedAt: params.verified ? new Date() : existing.emailVerifiedAt,
            isActive: true,
            deletedAt: null,
          },
        })
      : await prisma.user.create({
          data: {
            organizationId: org.id,
            email: params.email,
            passwordHash,
            fullName: params.fullName,
            phone: params.phone,
            emailVerifiedAt: params.verified ? new Date() : null,
          },
        });

    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: roles[params.role].id },
    });
    return user;
  }

  await upsertUser({
    email: 'admin@eventosalfa.local',
    password: 'Admin123!',
    fullName: 'Administrador Alfa',
    role: SystemRole.ADMIN,
    verified: true,
  });

  await upsertUser({
    email: 'reclutador@eventosalfa.local',
    password: 'Recruiter123!',
    fullName: 'Reclutador Alfa',
    role: SystemRole.RECRUITER,
    verified: true,
  });

  await upsertUser({
    email: 'supervisor@eventosalfa.local',
    password: 'Supervisor123!',
    fullName: 'Supervisor Alfa',
    role: SystemRole.SUPERVISOR,
    verified: true,
  });

  const officerUser = await upsertUser({
    email: 'oficial@eventosalfa.local',
    password: 'Officer123!',
    fullName: 'Oficial Demo',
    role: SystemRole.OFFICER,
    phone: '88880000',
    verified: true,
  });

  const existingProfile = await prisma.officerProfile.findUnique({
    where: { userId: officerUser.id },
  });

  if (!existingProfile) {
    await prisma.officerProfile.create({
      data: {
        organizationId: org.id,
        userId: officerUser.id,
        fullName: 'Oficial Demo',
        identification: '1-2345-6789',
        birthDate: new Date('1990-01-15'),
        email: 'oficial@eventosalfa.local',
        phone: '88880000',
        address: 'San José, Costa Rica',
        bankName: 'BAC',
        bankAccountNumber: '1234567890',
        sinpeNumber: '88880000',
        emergencyContactName: 'Contacto Demo',
        emergencyContactPhone: '88881111',
        status: OfficerStatus.APPROVED,
        statusHistory: {
          create: {
            fromStatus: OfficerStatus.PENDING,
            toStatus: OfficerStatus.APPROVED,
            reason: 'Seed inicial',
            changedById: officerUser.id,
          },
        },
      },
    });
  } else if (existingProfile.status !== OfficerStatus.APPROVED) {
    await prisma.officerProfile.update({
      where: { id: existingProfile.id },
      data: { status: OfficerStatus.APPROVED, deletedAt: null },
    });
  }

  const sampleEvent = await prisma.event.findFirst({
    where: { organizationId: org.id, name: 'Evento Demo Alfa' },
  });
  let event = sampleEvent;
  if (!event) {
    const start = new Date();
    start.setDate(start.getDate() + 10);
    start.setHours(18, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23, 0, 0, 0);
    event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Evento Demo Alfa',
        description: 'Evento de demostración para pruebas del sistema Eventos Alfa.',
        date: start,
        startTime: start,
        endTime: end,
        placeName: 'Estadio Nacional',
        address: 'La Sabana, San José',
        requiredOfficers: 10,
        uniformType: UniformType.FORMAL,
        paymentAmount: 45000,
        autoApproveApplications: false,
        status: EventStatus.ACTIVE,
      },
    });
  }

  const officerProfile =
    existingProfile ??
    (await prisma.officerProfile.findUnique({ where: { userId: officerUser.id } }));

  if (officerProfile && event) {
    await prisma.eventApplication.upsert({
      where: {
        eventId_officerId: { eventId: event.id, officerId: officerProfile.id },
      },
      update: {
        status: 'PENDING',
        waitlistPosition: null,
        cancelledAt: null,
        decidedAt: null,
        decisionNotes: null,
        notes: 'Solicitud demo lista para confirmación del staff',
      },
      create: {
        eventId: event.id,
        officerId: officerProfile.id,
        status: 'PENDING',
        notes: 'Solicitud demo lista para confirmación del staff',
      },
    });
  }

  for (const tpl of DEFAULT_MESSAGE_TEMPLATES) {
    await prisma.messageTemplate.upsert({
      where: {
        organizationId_code_channel: {
          organizationId: org.id,
          code: tpl.code,
          channel: tpl.channel,
        },
      },
      update: {},
      create: {
        organizationId: org.id,
        code: tpl.code,
        channel: tpl.channel,
        name: tpl.name,
        subject: tpl.subject,
        body: tpl.body,
      },
    });
  }

  await prisma.organization.update({
    where: { id: org.id },
    data: {
      settings: {
        email: {
          provider: 'log',
          fromName: 'Eventos Alfa',
          fromEmail: 'noreply@eventosalfa.local',
          smtpHost: null,
          smtpPort: 465,
          smtpSecure: true,
          smtpUser: null,
          smtpPassword: null,
          resendApiKey: null,
        },
      },
    },
  });

  console.log('Seed completed for organization', org.slug);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
