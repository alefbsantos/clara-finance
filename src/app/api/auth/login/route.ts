import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkPassword,
  clearLoginFailures,
  createSessionToken,
  isAuthEnabled,
  loginBlocked,
  registerLoginFailure,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "@/lib/auth";
import { apiError, AppError, guardWrite } from "@/lib/http";

export const runtime = "nodejs";

const bodySchema = z.object({ password: z.string().min(1).max(512) });

function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthEnabled()) throw new AppError("Login não configurado.", 404);
    guardWrite(request);
    const ip = clientIp(request);
    if (loginBlocked(ip))
      throw new AppError("Muitas tentativas. Aguarde 15 minutos.", 429);
    const { password } = bodySchema.parse(await request.json());
    if (!checkPassword(password)) {
      registerLoginFailure(ip);
      throw new AppError("Senha incorreta.", 401);
    }
    clearLoginFailures(ip);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, createSessionToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    return apiError(error);
  }
}
