export type ApiErrorBody = {
  code: string;
  message: string;
  details?: unknown;
  correlationId?: string;
};

export type Paginated<T> = {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type AuthTokens = {
  accessToken: string;
  expiresIn: number;
};

export type SessionUser = {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
  officerProfileId?: string | null;
};
