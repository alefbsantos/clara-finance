import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Login de usuário único para uso hospedado.
 * Ativo quando APP_PASSWORD está definido. A sessão é um cookie assinado
 * (HMAC-SHA256 com SESSION_SECRET) com data de expiração.
 */
export const SESSION_COOKIE = "clara_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export function isAuthEnabled(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET || "";
  if (secret.length < 32)
    throw new Error("SESSION_SECRET ausente ou curto (mínimo 32 caracteres).");
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function createSessionToken(now = Date.now()): string {
  const expires = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  const payload = `v1.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  now = Date.now(),
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expires = Number(parts[1]);
  if (!Number.isInteger(expires) || expires * 1000 <= now) return false;
  try {
    return safeEqual(parts[2], sign(`${parts[0]}.${parts[1]}`));
  } catch {
    return false;
  }
}

export function checkPassword(candidate: string): boolean {
  const expected = process.env.APP_PASSWORD || "";
  if (!expected) return false;
  return safeEqual(candidate, expected);
}

/** Lê o cookie de sessão de um cabeçalho Cookie bruto. */
export function sessionFromCookieHeader(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Limite simples de tentativas de login por IP (memória do processo).
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function loginBlocked(ip: string, now = Date.now()): boolean {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (entry.until <= now) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function registerLoginFailure(ip: string, now = Date.now()) {
  const entry = failures.get(ip);
  if (!entry || entry.until <= now)
    failures.set(ip, { count: 1, until: now + WINDOW_MS });
  else entry.count += 1;
}

export function clearLoginFailures(ip: string) {
  failures.delete(ip);
}
