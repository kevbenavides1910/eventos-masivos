import { z } from 'zod';
import {
  ApplicationStatus,
  DocumentType,
  EventStatus,
  OfficerStatus,
  UniformType,
} from './enums';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Debe incluir mayúscula')
    .regex(/[a-z]/, 'Debe incluir minúscula')
    .regex(/[0-9]/, 'Debe incluir número'),
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: registerSchema.shape.password,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: registerSchema.shape.password,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

export const officerProfileSchema = z.object({
  fullName: z.string().min(2).max(120),
  identification: z.string().min(5).max(30),
  birthDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  address: z.string().min(5).max(250),
  bankName: z.string().min(2).max(80),
  bankAccountNumber: z.string().min(5).max(40),
  sinpeNumber: z.string().min(8).max(20),
  emergencyContactName: z.string().min(2).max(120),
  emergencyContactPhone: z.string().min(8).max(20),
});

export const changeOfficerStatusSchema = z.object({
  status: z.nativeEnum(OfficerStatus),
  reason: z.string().min(2).max(500),
  notes: z.string().max(2000).optional(),
});

export const createEventSchema = z.object({
  name: z.string().min(3).max(160),
  description: z.string().min(10).max(5000),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  placeName: z.string().min(2).max(200),
  address: z.string().min(5).max(300),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  requiredOfficers: z.number().int().min(1).max(5000),
  uniformType: z.nativeEnum(UniformType),
  paymentAmount: z.number().positive(),
  observations: z.string().max(5000).optional(),
  autoApproveApplications: z.boolean().default(false),
  coverImageKey: z.string().optional().nullable(),
  supervisorIds: z.array(z.string().cuid()).default([]),
  status: z.nativeEnum(EventStatus).default(EventStatus.DRAFT),
});

export const updateEventSchema = createEventSchema.partial();

export const applyToEventSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export const applicationDecisionSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export const assignOfficerSchema = z.object({
  officerId: z.string().cuid(),
  role: z.enum(['TITULAR', 'BACKUP']),
  notes: z.string().max(1000).optional(),
});

export const emailSettingsSchema = z.object({
  provider: z.enum(['smtp', 'resend', 'log']).default('smtp'),
  fromName: z.string().min(1).max(120).default('Eventos Alfa'),
  fromEmail: z.string().email(),
  smtpHost: z.string().max(200).optional().nullable(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().nullable(),
  smtpSecure: z.boolean().default(true),
  smtpUser: z.string().max(200).optional().nullable(),
  smtpPassword: z.string().max(500).optional().nullable(),
  resendApiKey: z.string().max(200).optional().nullable(),
});

export const messageTemplateUpdateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  subject: z.string().max(250).optional().nullable(),
  body: z.string().min(1).max(20000).optional(),
  isActive: z.boolean().optional(),
});

export type EmailSettingsInput = z.infer<typeof emailSettingsSchema>;


export const markAttendanceSchema = z.object({
  status: z.enum([ApplicationStatus.ATTENDED, ApplicationStatus.NO_SHOW]),
  notes: z.string().max(1000).optional(),
});

export const documentConfirmSchema = z.object({
  type: z.nativeEnum(DocumentType),
  r2Key: z.string().min(3),
  mimeType: z.string().min(3).max(100),
  fileName: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export const presignUploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(100),
  sizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
  folder: z.enum(['officers', 'events', 'misc']).default('officers'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OfficerProfileInput = z.infer<typeof officerProfileSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
