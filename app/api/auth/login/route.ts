import { NextRequest, NextResponse } from "next/server";
import { getServerConfig, SESSION_DURATION_SECONDS } from "@/lib/config";
import { logger } from "@/lib/logger";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyCredentials,
} from "@/lib/security/auth";
import {
  checkRateLimit,
  extractClientIdentifier,
} from "@/lib/security/rate-limit";
import { loginRequestSchema } from "@/lib/security/validation";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const clientIp = extractClientIdentifier(request.headers);
  const rate = checkRateLimit(`login:${clientIp}`, 10, 5 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak percobaan login. Silakan coba beberapa menit lagi.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = loginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input login tidak valid." },
      { status: 400 }
    );
  }

  const authResult = verifyCredentials(
    parsed.data.username,
    parsed.data.password
  );

  if (!authResult.valid) {
    logger.warn("auth_login_failed", { clientIp });
    return NextResponse.json({ error: authResult.reason }, { status: 401 });
  }

  const token = createSessionToken(authResult.username, authResult.role);
  const config = getServerConfig();

  logger.info("auth_login_success", { role: authResult.role, clientIp });

  const response = NextResponse.json({
    authenticated: true,
    username: authResult.username,
    role: authResult.role,
  });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });

  return response;
}
