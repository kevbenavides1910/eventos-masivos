export const keys = {
  me: ['auth', 'me'] as const,
  dashboard: ['dashboard'] as const,
  officers: (q = '') => ['officers', q] as const,
  officer: (id: string) => ['officer', id] as const,
  events: ['events'] as const,
  event: (id: string) => ['events', id] as const,
  availableEvents: ['events', 'available'] as const,
  applications: ['applications'] as const,
  notifications: ['notifications'] as const,
};

