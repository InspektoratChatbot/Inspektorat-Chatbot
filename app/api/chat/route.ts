import { NextRequest, NextResponse } from "next/server";
import { processChatRequest } from "@/lib/chat/engine";
import { GeminiServiceError } from "@/lib/gemini/client";
import { logger } from "@/lib/logger";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";
import {
  checkRateLimit,
  extractClientIdentifier,
} from "@/lib/security/rate-limit";
import { chatRequestSchema } from "@/lib/security/validation";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const clientIp = extractClientIdentifier(request.headers);
  const rate = checkRateLimit(`chat:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Batas permintaan percakapan tercapai. Harap tunggu beberapa saat sebelum mengirim pertanyaan kembali.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = chatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Validasi input pertanyaan gagal.",
      },
      { status: 400 }
    );
  }

  const session = await getServerSession();
  const role = getRoleFromSession(session);

  try {
    const result = await processChatRequest({
      question: parsed.data.question,
      mode: parsed.data.mode,
      history: parsed.data.history,
      role,
    });

    return NextResponse.json(result, {
      headers: {
        "X-RateLimit-Remaining": String(rate.remaining),
      },
    });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    logger.error("chat_route_unexpected_error", {
      clientIp,
      mode: parsed.data.mode,
    });
    return NextResponse.json(
      { error: "Terjadi kesalahan internal server saat memproses pertanyaan." },
      { status: 500 }
    );
  }
}
