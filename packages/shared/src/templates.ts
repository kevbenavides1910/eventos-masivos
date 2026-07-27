import { NotificationChannel, NotificationType } from './enums';

export type DefaultMessageTemplate = {
  code: NotificationType;
  channel: NotificationChannel;
  name: string;
  subject: string;
  body: string;
};

/** Variables soportadas: {{officerName}} {{eventName}} {{eventDate}} {{eventTime}} {{placeName}} {{roleLabel}} {{orgName}} */
export const DEFAULT_MESSAGE_TEMPLATES: DefaultMessageTemplate[] = [
  {
    code: NotificationType.REGISTER_RECEIVED,
    channel: NotificationChannel.EMAIL,
    name: 'Registro recibido',
    subject: 'Recibimos tu registro — {{orgName}}',
    body: 'Hola {{officerName}},\n\nRecibimos tu registro. Completa tu expediente y documentos para continuar el proceso de revisión.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.EMAIL_VERIFICATION,
    channel: NotificationChannel.EMAIL,
    name: 'Verificación de correo',
    subject: 'Verifica tu correo — {{orgName}}',
    body: 'Hola {{officerName}},\n\nConfirma tu correo abriendo este enlace:\n{{verifyUrl}}\n\nSi no creaste esta cuenta, ignora este mensaje.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.PASSWORD_RESET,
    channel: NotificationChannel.EMAIL,
    name: 'Recuperar contraseña',
    subject: 'Restablece tu contraseña — {{orgName}}',
    body: 'Hola {{officerName}},\n\nUsa este enlace para restablecer tu contraseña (válido por 1 hora):\n{{resetUrl}}\n\nSi no lo solicitaste, ignora este mensaje.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REGISTER_APPROVED,
    channel: NotificationChannel.EMAIL,
    name: 'Registro aprobado',
    subject: 'Tu perfil fue aprobado — {{orgName}}',
    body: 'Hola {{officerName}},\n\nTu perfil de oficial fue aprobado. Ya puedes postularte a eventos disponibles.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REGISTER_REJECTED,
    channel: NotificationChannel.EMAIL,
    name: 'Registro rechazado',
    subject: 'Actualización de tu registro — {{orgName}}',
    body: 'Hola {{officerName}},\n\nTu registro no fue aprobado en este momento. Revisa observaciones en tu expediente o contacta al reclutador.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.EVENT_CONFIRMED,
    channel: NotificationChannel.EMAIL,
    name: 'Confirmado como titular',
    subject: 'Confirmado como titular — {{eventName}}',
    body: 'Hola {{officerName}},\n\nTu participación como oficial titular en "{{eventName}}" ha sido confirmada.\nFecha: {{eventDate}} · Hora: {{eventTime}}\nLugar: {{placeName}}\n\nAsiste puntual y sigue las instrucciones del supervisor.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.EVENT_BACKUP_CONFIRMED,
    channel: NotificationChannel.EMAIL,
    name: 'Confirmado como backup',
    subject: 'Confirmado como backup — {{eventName}}',
    body: 'Hola {{officerName}},\n\nFuiste confirmado como oficial de respaldo (backup) en "{{eventName}}".\nFecha: {{eventDate}} · Hora: {{eventTime}}\nLugar: {{placeName}}\n\nTe contactaremos si un titular libera su cupo.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.EVENT_CANCELLED,
    channel: NotificationChannel.EMAIL,
    name: 'Evento cancelado',
    subject: 'Evento cancelado — {{eventName}}',
    body: 'Hola {{officerName}},\n\nEl evento "{{eventName}}" fue cancelado. Tu postulación ya no requiere asistencia.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.SCHEDULE_CHANGED,
    channel: NotificationChannel.EMAIL,
    name: 'Cambio de horario',
    subject: 'Cambio de horario — {{eventName}}',
    body: 'Hola {{officerName}},\n\nHubo un cambio de horario en "{{eventName}}".\nNueva fecha/hora: {{eventDate}} {{eventTime}}\nLugar: {{placeName}}\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REMINDER_8D,
    channel: NotificationChannel.EMAIL,
    name: 'Recordatorio 8 días',
    subject: 'Recordatorio (8 días) — {{eventName}}',
    body: 'Hola {{officerName}},\n\nQuedan 8 días para "{{eventName}}" ({{eventDate}} {{eventTime}} en {{placeName}}).\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REMINDER_3D,
    channel: NotificationChannel.EMAIL,
    name: 'Recordatorio 3 días',
    subject: 'Recordatorio (3 días) — {{eventName}}',
    body: 'Hola {{officerName}},\n\nQuedan 3 días para "{{eventName}}" ({{eventDate}} {{eventTime}} en {{placeName}}).\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REMINDER_24H,
    channel: NotificationChannel.EMAIL,
    name: 'Recordatorio 24 horas',
    subject: 'Recordatorio (24 h) — {{eventName}}',
    body: 'Hola {{officerName}},\n\nMañana es "{{eventName}}" a las {{eventTime}} en {{placeName}}.\n\nEquipo {{orgName}}',
  },
  {
    code: NotificationType.REMINDER_2H,
    channel: NotificationChannel.EMAIL,
    name: 'Recordatorio 2 horas',
    subject: 'Recordatorio (2 h) — {{eventName}}',
    body: 'Hola {{officerName}},\n\nFaltan 2 horas para "{{eventName}}" en {{placeName}}. Prepárate para el check-in.\n\nEquipo {{orgName}}',
  },
];

export function renderTemplate(
  template: string,
  vars: Record<string, string | undefined | null>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}
