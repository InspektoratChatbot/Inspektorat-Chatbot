import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config";
import {
  getRoleFromSession,
  getServerSession,
  isAuthConfigured,
} from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  const role = getRoleFromSession(session);
  const config = getServerConfig();

  return NextResponse.json({
    authenticated: Boolean(session),
    role,
    username: session?.username ?? null,
    expiresAt: session?.expiresAt ?? null,
    authConfigured: isAuthConfigured(),
    accessScope: config.appAccessScope,
  });
}
