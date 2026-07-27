export type JwtPayload = {
  sub: string;
  orgId: string;
  email: string;
  roles: string[];
  permissions: string[];
};
