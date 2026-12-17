import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getServerConfig, SESSION_DURATION_SECONDS } from "@/lib/config";
import type { SessionUser, UserRole } from "@/types/auth";

export const SESSION_COOKIE_NAME = "inspektorat_session";

function constantTimeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to reduce timing variance
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSigningSecret(): string | null {
  const { sessionSecret } = getServerConfig();
  if (!sessionSecret || sessionSecret.length < 16) {
    return null;
  }
  return sessionSecret;
}

export function isAuthConfigured(): boolean {
  const config = getServerConfig();
  const hasSecret = Boolean(getSigningSecret());
  const hasAdmin = Boolean(config.adminUsername && config.adminPassword);
  const hasAsn = Boolean(config.asnUsername && config.asnPassword);
  return hasSecret && (hasAdmin || hasAsn);
}

export function verifyCredentials(
  username: string,
  password: string
): { valid: true; role: Exclude<UserRole, "public">; username: string } | { valid: false; reason: string } {
  const config = getServerConfig();
  if (!getSigningSecret()) {
    return {
      valid: false,
      reason: "Konfigurasi keamanan sesi server (SESSION_SECRET) belum diatur.",
    };
  }

  if (
    config.adminUsername &&
    config.adminPassword &&
    constantTimeCompare(username, config.adminUsername) &&
    constantTimeCompare(password, config.adminPassword)
  ) {
    return { valid: true, role: "admin", username: config.adminUsername };
  }

  if (
    config.asnUsername &&
    config.asnPassword &&
    constantTimeCompare(username, config.asnUsername) &&
    constantTimeCompare(password, config.asnPassword)
  ) {
    return { valid: true, role: "asn", username: config.asnUsername };
  }

  if (!config.adminUsername && !config.asnUsername) {
    return {
      valid: false,
      reason: "Akun ASN/Admin belum dikonfigurasi pada environment variables server.",
    };
  }

  return { valid: false, reason: "Username atau password tidak valid." };
}

export function createSessionToken(
  username: string,
  role: Exclude<UserRole, "public">
): string {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("SESSION_SECRET belum dikonfigurasi.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionUser = {
    username,
    role,
    issuedAt: nowSec,
    expiresAt: nowSec + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  if (!constantTimeCompare(signature, expectedSignature)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as SessionUser;

    if (
      !parsed ||
      typeof parsed.username !== "string" ||
      (parsed.role !== "admin" && parsed.role !== "asn") ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.expiresAt <= nowSec) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export function getRoleFromSession(session: SessionUser | null): UserRole {
  return session?.role ?? "public";
}
