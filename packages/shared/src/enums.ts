export const OfficerStatus = {
  PENDING: 'PENDING',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
  VETTED: 'VETTED',
} as const;
export type OfficerStatus = (typeof OfficerStatus)[keyof typeof OfficerStatus];

export const EventStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  CANCELLED: 'CANCELLED',
  FINISHED: 'FINISHED',
} as const;
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

export const ApplicationStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CONFIRMED_BACKUP: 'CONFIRMED_BACKUP',
  WAITLISTED: 'WAITLISTED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
  NO_SHOW: 'NO_SHOW',
  ATTENDED: 'ATTENDED',
} as const;
export type ApplicationStatus = (typeof ApplicationStatus)[keyof typeof ApplicationStatus];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Aprobado titular',
  CONFIRMED_BACKUP: 'Aprobado backup',
  WAITLISTED: 'Lista de espera',
  CANCELLED: 'Cancelado',
  REJECTED: 'Rechazado',
  NO_SHOW: 'No asistió',
  ATTENDED: 'Asistió',
};

export const DocumentType = {
  ID_FRONT: 'ID_FRONT',
  ID_BACK: 'ID_BACK',
  CARRY_PERMIT: 'CARRY_PERMIT',
  SECURITY_AGENT_CARD: 'SECURITY_AGENT_CARD',
  PROFILE_PHOTO: 'PROFILE_PHOTO',
  OTHER: 'OTHER',
} as const;
export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];

/** Documentos obligatorios al completar el registro del oficial */
export const REQUIRED_OFFICER_DOCUMENTS: DocumentType[] = [
  DocumentType.ID_FRONT,
  DocumentType.ID_BACK,
  DocumentType.CARRY_PERMIT,
  DocumentType.SECURITY_AGENT_CARD,
  DocumentType.PROFILE_PHOTO,
];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  ID_FRONT: 'Foto cédula (frente)',
  ID_BACK: 'Foto cédula (reverso)',
  CARRY_PERMIT: 'Carné de portación',
  SECURITY_AGENT_CARD: 'Carné agente de seguridad',
  PROFILE_PHOTO: 'Fotografía de perfil',
  OTHER: 'Otro documento',
};

export const NotificationChannel = {
  EMAIL: 'EMAIL',
  WHATSAPP: 'WHATSAPP',
  PUSH: 'PUSH',
} as const;
export type NotificationChannel = (typeof NotificationChannel)[keyof typeof NotificationChannel];

export const NotificationType = {
  REGISTER_RECEIVED: 'REGISTER_RECEIVED',
  REGISTER_APPROVED: 'REGISTER_APPROVED',
  REGISTER_REJECTED: 'REGISTER_REJECTED',
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
  EVENT_CONFIRMED: 'EVENT_CONFIRMED',
  EVENT_BACKUP_CONFIRMED: 'EVENT_BACKUP_CONFIRMED',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
  SCHEDULE_CHANGED: 'SCHEDULE_CHANGED',
  REMINDER_8D: 'REMINDER_8D',
  REMINDER_3D: 'REMINDER_3D',
  REMINDER_24H: 'REMINDER_24H',
  REMINDER_2H: 'REMINDER_2H',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const UniformType = {
  FORMAL: 'FORMAL',
  TACTICAL: 'TACTICAL',
  EVENT_BRANDED: 'EVENT_BRANDED',
  CIVIL: 'CIVIL',
} as const;
export type UniformType = (typeof UniformType)[keyof typeof UniformType];

export const DeliveryStatus = {
  PENDING: 'PENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;
export type DeliveryStatus = (typeof DeliveryStatus)[keyof typeof DeliveryStatus];

export const CheckInMethod = {
  QR: 'QR',
  GPS: 'GPS',
  SIGNATURE: 'SIGNATURE',
  PHOTO: 'PHOTO',
  MANUAL: 'MANUAL',
} as const;
export type CheckInMethod = (typeof CheckInMethod)[keyof typeof CheckInMethod];

/** System role codes seeded at bootstrap */
export const SystemRole = {
  OFFICER: 'OFFICER',
  RECRUITER: 'RECRUITER',
  SUPERVISOR: 'SUPERVISOR',
  ADMIN: 'ADMIN',
} as const;
export type SystemRole = (typeof SystemRole)[keyof typeof SystemRole];
