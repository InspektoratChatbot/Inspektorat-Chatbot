import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config";
import { SESSION_COOKIE_NAME } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function POST() {
  const config = getServerConfig();
  const response = NextResponse.json({ authenticated: false });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: 0,
  });

  return response;
}
