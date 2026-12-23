import type { Request, Response } from "express";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "../drizzle/schema";
import { ENV } from "./_core/env";

export const CEMAG_ADMIN_EMAIL = "pcp1@cemag.com.br";
export const CEMAG_SESSION_COOKIE = "cemag_session";
export const CEMAG_SESSION_MAX_AGE_SECONDS = 48 * 60 * 60;
const CEMAG_EMAIL_REGEX = /^[^\s@]+@(cemag|itaueira)\.com\.br$/i;
// Senha padrão de acesso, enquanto não existe a área de administração de senhas.
// Pode ser trocada sem mexer no código pela variável CEMAG_LOGIN_PASSWORD.
export const DEFAULT_LOGIN_PASSWORD = "000000";
const DEV_FALLBACK_SECRET = "cemag-development-secret";

// Ambiente "estrito": produção ou qualquer deploy na Vercel (inclusive previews, que também ficam na internet).
export function isStrictEnvironment(env: NodeJS.ProcessEnv = process.env) {
  return env.NODE_ENV === "production" || Boolean(env.VERCEL);
}

// Fonte única da senha de acesso: a futura área de admin deve substituir esta função
// (ex.: ler a senha/hash do banco) sem precisar alterar o restante do fluxo de login.
export function getLoginPassword(env: NodeJS.ProcessEnv = process.env): string {
  return env.CEMAG_LOGIN_PASSWORD?.trim() || DEFAULT_LOGIN_PASSWORD;
}

// Compara as senhas em tempo constante (via hash) para não vazar informação por tempo de resposta.
function safeEqual(a: string, b: string) {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

// Limite simples de tentativas de login (em memória, por instância do servidor).
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; firstAt: number }>();

function attemptKey(email: string, ip: string) {
  return `${normalizeEmail(email)}|${ip}`;
}

export function isLoginLocked(email: string, ip: string, now = Date.now()) {
  const entry = failedAttempts.get(attemptKey(email, ip));
  if (!entry) return false;
  if (now - entry.firstAt > LOCKOUT_WINDOW_MS) {
    failedAttempts.delete(attemptKey(email, ip));
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

export function registerFailedLogin(email: string, ip: string, now = Date.now()) {
  const key = attemptKey(email, ip);
  const entry = failedAttempts.get(key);
  if (!entry || now - entry.firstAt > LOCKOUT_WINDOW_MS) failedAttempts.set(key, { count: 1, firstAt: now });
  else entry.count += 1;
  // Evita crescimento indefinido do mapa.
  if (failedAttempts.size > 10_000) {
    for (const [k, v] of Array.from(failedAttempts)) if (now - v.firstAt > LOCKOUT_WINDOW_MS) failedAttempts.delete(k);
  }
}

export function clearFailedLogins(email: string, ip: string) {
  failedAttempts.delete(attemptKey(email, ip));
}

export function getClientIp(req: Request) {
  const forwarded = req.headers?.["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return first || req.ip || "desconhecido";
}

function parseCookieHeader(header: string) {
  return Object.fromEntries(header.split(";").map((part) => {
    const index = part.indexOf("=");
    if (index < 0) return ["", ""];
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
}

function serializeCookie(name: string, value: string, options: { httpOnly: boolean; secure: boolean; sameSite: "lax"; path: string; maxAge: number }) {
  return `${name}=${encodeURIComponent(value)}; Max-Age=${options.maxAge}; Path=${options.path}; SameSite=Lax${options.httpOnly ? "; HttpOnly" : ""}${options.secure ? "; Secure" : ""}`;
}

// Resolve o segredo das sessões:
// 1) JWT_SECRET, se configurado (recomendado);
// 2) senão, um segredo derivado da chave privada do Google (só existe no servidor, nunca no navegador);
// 3) fora de produção, um segredo de desenvolvimento.
// Em produção nunca usa um valor conhecido publicamente: sem nenhum segredo, as sessões ficam desativadas.
export function resolveSessionSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const explicit = env.JWT_SECRET?.trim() || (env === process.env ? ENV.cookieSecret : "");
  if (explicit) return explicit;
  const googleKey = env.GOOGLE_PRIVATE_KEY?.trim();
  if (googleKey) return createHmac("sha256", googleKey).update("cemag-session-secret-v1").digest("base64url");
  return isStrictEnvironment(env) ? null : DEV_FALLBACK_SECRET;
}

function secretKey() {
  const secret = resolveSessionSecret();
  if (!secret) throw new Error("Nenhum segredo de sessão configurado (defina JWT_SECRET): login desativado por segurança.");
  return new TextEncoder().encode(secret);
}

// Usado na inicialização para avisar cedo sobre configuração insegura.
export function getSecurityConfigProblems(env: NodeJS.ProcessEnv = process.env) {
  const problems: string[] = [];
  if (!isStrictEnvironment(env)) return problems;
  const secret = env.JWT_SECRET?.trim() ?? "";
  if (!secret && !resolveSessionSecret(env)) problems.push("Nenhum segredo de sessão: defina JWT_SECRET, senão ninguém conseguirá entrar.");
  else if (secret && secret.length < 32) problems.push("JWT_SECRET é curto demais (use 32+ caracteres aleatórios).");
  return problems;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isCemagEmail(email: string) {
  return CEMAG_EMAIL_REGEX.test(normalizeEmail(email));
}

export function isCemagAdmin(email: string) {
  return normalizeEmail(email) === CEMAG_ADMIN_EMAIL;
}

export function validateCemagCredentials(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const expected = getLoginPassword();
  // Sempre executa a comparação, mesmo com e-mail inválido, para manter tempo de resposta uniforme.
  const passwordOk = safeEqual(password, expected);
  return isCemagEmail(normalizedEmail) && passwordOk;
}

function userFromEmail(email: string): User {
  const now = new Date();
  return {
    id: -1,
    openId: `cemag:${email}`,
    name: email.split("@")[0],
    email,
    loginMethod: "cemag-password",
    role: isCemagAdmin(email) ? "admin" : "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
  };
}

export async function createCemagSession(res: Response, req: Request, email: string) {
  const normalizedEmail = normalizeEmail(email);
  const now = Date.now();
  const token = await new SignJWT({
    email: normalizedEmail,
    role: isCemagAdmin(normalizedEmail) ? "admin" : "user",
    lastActivity: now,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${CEMAG_SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());

  res.setHeader("Set-Cookie", serializeCookie(CEMAG_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: req.protocol === "https" || req.headers["x-forwarded-proto"] === "https",
    sameSite: "lax",
    path: "/",
    maxAge: CEMAG_SESSION_MAX_AGE_SECONDS,
  }));
}

export async function readCemagSession(req: Request): Promise<User | null> {
  const token = parseCookieHeader(req.headers.cookie || "")[CEMAG_SESSION_COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const email = typeof payload.email === "string" ? normalizeEmail(payload.email) : "";
    const lastActivity = typeof payload.lastActivity === "number" ? payload.lastActivity : 0;
    if (!email || !isCemagEmail(email) || !lastActivity || Date.now() - lastActivity >= CEMAG_SESSION_MAX_AGE_SECONDS * 1000) return null;
    return userFromEmail(email);
  } catch {
    return null;
  }
}

export function clearCemagSession(res: Response, req: Request) {
  if (typeof res.setHeader === "function") {
    res.setHeader("Set-Cookie", serializeCookie(CEMAG_SESSION_COOKIE, "", {
      httpOnly: true,
      secure: req.protocol === "https" || req.headers["x-forwarded-proto"] === "https",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    }));
  }
}
