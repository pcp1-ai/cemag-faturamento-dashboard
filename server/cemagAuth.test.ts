import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import {
  CEMAG_ADMIN_EMAIL,
  getLoginPassword,
  resolveSessionSecret,
  getSecurityConfigProblems,
  isLoginLocked,
  readCemagSession,
  registerFailedLogin,
  validateCemagCredentials,
} from "./cemagAuth";
import type { TrpcContext } from "./_core/context";

function createContext() {
  const headers: Record<string, string> = {};
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "http", headers } as TrpcContext["req"],
    res: {
      setHeader: (name: string, value: string) => { headers[name.toLowerCase()] = value; },
      clearCookie: () => undefined,
    } as TrpcContext["res"],
  };
  return { ctx, headers };
}

describe("autenticação central CEMAG", () => {
  it("aceita somente credenciais CEMAG e identifica pcp1 como administradora", () => {
    expect(validateCemagCredentials(CEMAG_ADMIN_EMAIL, "000000")).toBe(true);
    expect(validateCemagCredentials("analista@cemag.com.br", "000000")).toBe(true);
    expect(validateCemagCredentials("analista@itaueira.com.br", "000000")).toBe(true);
    expect(validateCemagCredentials("ANALISTA@ITAUEIRA.COM.BR", "000000")).toBe(true);
    expect(validateCemagCredentials("analista@gmail.com", "000000")).toBe(false);
    expect(validateCemagCredentials(CEMAG_ADMIN_EMAIL, "senha-incorreta")).toBe(false);
  });

  it("cria uma sessão de servidor com perfil administrativo", async () => {
    const { ctx, headers } = createContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.login({ email: CEMAG_ADMIN_EMAIL, password: "000000" });
    expect(result).toEqual({ success: true, email: CEMAG_ADMIN_EMAIL });
    expect(headers["set-cookie"]).toContain("cemag_session=");
    ctx.req.headers.cookie = headers["set-cookie"];
    const session = await readCemagSession(ctx.req);
    expect(session?.email).toBe(CEMAG_ADMIN_EMAIL);
    expect(session?.role).toBe("admin");
  });

  it("recusa a sessão quando o timestamp de atividade está ausente ou inválido", async () => {
    const { ctx } = createContext();
    ctx.req.headers.cookie = "cemag_session=token-invalido";
    await expect(readCemagSession(ctx.req)).resolves.toBeNull();
  });
});

describe("proteções de segurança do login", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("usa a senha da variável CEMAG_LOGIN_PASSWORD quando definida", () => {
    vi.stubEnv("CEMAG_LOGIN_PASSWORD", "senha-forte-123");
    expect(validateCemagCredentials("analista@cemag.com.br", "senha-forte-123")).toBe(true);
    expect(validateCemagCredentials("analista@cemag.com.br", "000000")).toBe(false);
  });

  it("usa a senha padrão 000000 em qualquer ambiente quando não há variável configurada", () => {
    expect(getLoginPassword({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("000000");
    expect(getLoginPassword({ VERCEL: "1" } as NodeJS.ProcessEnv)).toBe("000000");
    expect(getLoginPassword({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe("000000");
  });

  it("resolve o segredo de sessão sem nunca usar valor público em produção", () => {
    const prod = { NODE_ENV: "production" } as NodeJS.ProcessEnv;
    expect(resolveSessionSecret({ ...prod, JWT_SECRET: "segredo-explicito" })).toBe("segredo-explicito");
    const derivado = resolveSessionSecret({ ...prod, GOOGLE_PRIVATE_KEY: "chave-privada-google" });
    expect(derivado).toBeTruthy();
    expect(derivado).not.toContain("chave-privada-google");
    expect(derivado).not.toBe("cemag-development-secret");
    expect(resolveSessionSecret(prod)).toBeNull();
  });

  it("aponta configuração insegura em produção", () => {
    expect(getSecurityConfigProblems({ NODE_ENV: "production" } as NodeJS.ProcessEnv).some((p) => p.includes("JWT_SECRET"))).toBe(true);
    expect(getSecurityConfigProblems({ NODE_ENV: "production", JWT_SECRET: "curto" } as NodeJS.ProcessEnv).some((p) => p.includes("curto"))).toBe(true);
    expect(getSecurityConfigProblems({ NODE_ENV: "production", GOOGLE_PRIVATE_KEY: "k" } as NodeJS.ProcessEnv)).toEqual([]);
    expect(getSecurityConfigProblems({ NODE_ENV: "production", JWT_SECRET: "x".repeat(40) } as NodeJS.ProcessEnv)).toEqual([]);
  });

  it("não aceita sessões em produção sem JWT_SECRET", async () => {
    // Sessão criada em desenvolvimento (segredo padrão)...
    const { ctx, headers } = createContext();
    await appRouter.createCaller(ctx).auth.login({ email: CEMAG_ADMIN_EMAIL, password: "000000" });
    ctx.req.headers.cookie = headers["set-cookie"];
    // ...não pode ser aceita em produção sem JWT_SECRET, e não é possível criar novas sessões.
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_SECRET", "");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "");
    await expect(readCemagSession(ctx.req)).resolves.toBeNull();
    await expect(appRouter.createCaller(createContext().ctx).auth.login({ email: CEMAG_ADMIN_EMAIL, password: "000000" }))
      .rejects.toThrow(/JWT_SECRET/);
  });

  it("em produção com chave do Google, o login com 000000 funciona e a sessão é válida", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_SECRET", "");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "chave-privada-de-teste");
    const { ctx, headers } = createContext();
    await expect(appRouter.createCaller(ctx).auth.login({ email: "analista@cemag.com.br", password: "000000" }))
      .resolves.toEqual({ success: true, email: "analista@cemag.com.br" });
    ctx.req.headers.cookie = headers["set-cookie"];
    await expect(readCemagSession(ctx.req)).resolves.toMatchObject({ email: "analista@cemag.com.br" });
  });

  it("trava o login após 5 tentativas inválidas", () => {
    const email = "bloqueio@cemag.com.br";
    const ip = "10.0.0.1";
    for (let i = 0; i < 4; i++) registerFailedLogin(email, ip);
    expect(isLoginLocked(email, ip)).toBe(false);
    registerFailedLogin(email, ip);
    expect(isLoginLocked(email, ip)).toBe(true);
    expect(isLoginLocked(email, "10.0.0.2")).toBe(false);
    expect(isLoginLocked(email, ip, Date.now() + 16 * 60 * 1000)).toBe(false);
  });
});
