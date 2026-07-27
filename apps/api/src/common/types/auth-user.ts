export type AuthUser = {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
  officerProfileId?: string | null;
};
