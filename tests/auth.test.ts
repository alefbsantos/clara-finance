import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkPassword,
  createSessionToken,
  loginBlocked,
  registerLoginFailure,
  sessionFromCookieHeader,
  verifySessionToken,
} from "../src/lib/auth";

process.env.SESSION_SECRET = "x".repeat(40);
process.env.APP_PASSWORD = "senha-forte";

test("sessão válida é aceita e expira", () => {
  const now = Date.now();
  const token = createSessionToken(now);
  assert.equal(verifySessionToken(token, now), true);
  assert.equal(verifySessionToken(token, now + 31 * 24 * 3600 * 1000), false);
});

test("sessão adulterada ou com outro segredo é recusada", () => {
  const token = createSessionToken();
  const [v, exp, sig] = token.split(".");
  assert.equal(verifySessionToken(`${v}.${Number(exp) + 999}.${sig}`), false);
  assert.equal(verifySessionToken("lixo"), false);
  assert.equal(verifySessionToken(undefined), false);
  process.env.SESSION_SECRET = "y".repeat(40);
  assert.equal(verifySessionToken(token), false);
  process.env.SESSION_SECRET = "x".repeat(40);
});

test("segredo curto desativa sessões", () => {
  const token = createSessionToken();
  process.env.SESSION_SECRET = "curto";
  assert.equal(verifySessionToken(token), false);
  process.env.SESSION_SECRET = "x".repeat(40);
});

test("senha confere só quando igual", () => {
  assert.equal(checkPassword("senha-forte"), true);
  assert.equal(checkPassword("senha-fraca"), false);
});

test("lê o cookie de sessão do cabeçalho", () => {
  assert.equal(
    sessionFromCookieHeader("a=1; clara_session=v1.2.abc; b=2"),
    "v1.2.abc",
  );
  assert.equal(sessionFromCookieHeader("a=1"), null);
});

test("bloqueia após 5 falhas", () => {
  const ip = "203.0.113.9";
  for (let i = 0; i < 5; i++) registerLoginFailure(ip);
  assert.equal(loginBlocked(ip), true);
  assert.equal(loginBlocked("203.0.113.10"), false);
});
