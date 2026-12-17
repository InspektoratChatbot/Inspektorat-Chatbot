export type UserRole = "public" | "asn" | "admin";

export interface SessionUser {
  username: string;
  role: Exclude<UserRole, "public">;
  issuedAt: number;
  expiresAt: number;
}
