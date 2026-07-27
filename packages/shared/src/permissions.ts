/** Granular permission codes used by RBAC guards and PermissionGate */
export const Permission = {
  OFFICERS_READ: 'officers:read',
  OFFICERS_WRITE: 'officers:write',
  OFFICERS_REVIEW: 'officers:review',
  EVENTS_READ: 'events:read',
  EVENTS_WRITE: 'events:write',
  APPLICATIONS_READ: 'applications:read',
  APPLICATIONS_APPLY: 'applications:apply',
  APPLICATIONS_CONFIRM: 'applications:confirm',
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  ROLES_WRITE: 'roles:write',
  REPORTS_READ: 'reports:read',
  REPORTS_EXPORT: 'reports:export',
  NOTIFICATIONS_READ: 'notifications:read',
  NOTIFICATIONS_SEND: 'notifications:send',
  AUDIT_READ: 'audit:read',
  ORG_SETTINGS: 'org:settings',
} as const;

export type PermissionCode = (typeof Permission)[keyof typeof Permission];

export const ALL_PERMISSIONS = Object.values(Permission);

/** Default permission sets per system role */
export const ROLE_PERMISSIONS: Record<string, PermissionCode[]> = {
  OFFICER: [
    Permission.EVENTS_READ,
    Permission.APPLICATIONS_APPLY,
    Permission.APPLICATIONS_READ,
    Permission.NOTIFICATIONS_READ,
  ],
  SUPERVISOR: [
    Permission.OFFICERS_READ,
    Permission.EVENTS_READ,
    Permission.APPLICATIONS_READ,
    Permission.APPLICATIONS_CONFIRM,
    Permission.NOTIFICATIONS_READ,
    Permission.REPORTS_READ,
  ],
  RECRUITER: [
    Permission.OFFICERS_READ,
    Permission.OFFICERS_WRITE,
    Permission.OFFICERS_REVIEW,
    Permission.EVENTS_READ,
    Permission.EVENTS_WRITE,
    Permission.APPLICATIONS_READ,
    Permission.APPLICATIONS_CONFIRM,
    Permission.NOTIFICATIONS_READ,
    Permission.NOTIFICATIONS_SEND,
    Permission.REPORTS_READ,
    Permission.REPORTS_EXPORT,
  ],
  ADMIN: ALL_PERMISSIONS,
};
