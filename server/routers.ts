import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { clearCemagSession, createCemagSession, validateCemagCredentials, getClientIp, isLoginLocked, registerFailedLogin, clearFailedLogins } from "./cemagAuth";
import { upsertExternalSnapshot } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { obterFatoresExternos } from "./externalFactors";
import { queryPublishedBase } from "./chatBaseQuery";
import { buildChatSuggestions } from "./chatSuggestions";
import { getCompanySettings, getGoogleSheetBase, getGoogleSheetPage, getGoogleSheetRows, saveCompanySettings } from "./googleSheets";
import { getFaturamentoAnalytics } from "./faturamentoAnalytics";
import { formatChatResponse } from "./chatResponse";
import { CHAT_BUSINESS_DICTIONARY } from "../shared/chatDictionary";

const companySettingsInput = z.object({
  calendar: z.object({
    workingWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length),
    closures: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), label: z.string().trim().min(1).max(120) })).max(1000),
    workingOverrides: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(1000),
  }),
  targets: z.array(z.object({ ano: z.number().int().min(2000).max(2200), mes: z.number().int().min(1).max(12), meta: z.number().finite().min(0).max(1_000_000_000_000) })).max(1500)
    .refine((targets) => new Set(targets.map(({ ano, mes }) => `${ano}-${mes}`)).size === targets.length),
}).superRefine((value, ctx) => {
  for (const item of [...value.calendar.closures, ...value.calendar.workingOverrides.map((date) => ({ date, label: "" }))]) {
    const [year, month, day] = item.date.split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
      ctx.addIssue({ code: "custom", message: "Data invÃ¡lida no calendÃ¡rio.", path: ["calendar"] });
      break;
    }
  }
});

function extrairAno(valor: unknown): number | null {
  const texto = String(valor ?? "").trim();
  const br = texto.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (br) return Number(br[3]);
  const iso = texto.match(/^(\d{4})[\/-]\d{1,2}[\/-]\d{1,2}/);
  if (iso) return Number(iso[1]);
  const ano = texto.match(/\b(19\d{2}|20\d{2})\b/);
  return ano ? Number(ano[1]) : null;
}

async function obterPeriodoBaseCentral() {
  const rows = await getGoogleSheetRows();
  const anos = rows.map((row) => extrairAno(row.BAI_MOVIMENTAC?.trim() || row.BAI_EMISSAO))
    .filter((ano): ano is number => !!ano && ano >= 1900 && ano <= 2200);
  return anos.length ? { anoInicio: Math.min(...anos), anoFim: Math.max(...anos) } : null;
}
const chatMessageInput = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

function extrairDataTexto(valor: unknown): string | null {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) return valor.toISOString().slice(0, 10);
  if (typeof valor === "number" && valor > 20000 && valor < 100000) {
    const data = new Date(Date.UTC(1899, 11, 30) + valor * 86400000);
    return Number.isNaN(data.getTime()) ? null : data.toISOString().slice(0, 10);
  }
  const texto = String(valor ?? "").trim();
  const br = texto.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (br) return `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  const iso = texto.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  return iso ? `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}` : null;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    basePeriod: publicProcedure.query(async () => {
      try {
        const periodo = await obterPeriodoBaseCentral();
        return periodo ? { anoInicio: periodo.anoInicio, anoFim: periodo.anoFim } : null;
      } catch (error) {
        console.warn("[Auth] Não foi possível consultar o período da base central:", error);
        return null;
      }
    }),
    login: publicProcedure
      .input(z.object({ email: z.string().email(), password: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        const email = input.email.trim().toLowerCase();
        const ip = getClientIp(ctx.req);
        if (isLoginLocked(email, ip)) {
          return { success: false as const, message: "Muitas tentativas inválidas. Aguarde 15 minutos e tente novamente." };
        }
        if (!validateCemagCredentials(email, input.password)) {
          registerFailedLogin(email, ip);
          return { success: false as const, message: "E-mail corporativo ou senha inválidos. Use @cemag.com.br ou @itaueira.com.br." };
        }
        clearFailedLogins(email, ip);
        await createCemagSession(ctx.res, ctx.req, email);
        return { success: true as const, email };
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      clearCemagSession(ctx.res, ctx.req);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  ai: router({
    chat: protectedProcedure
      .input(z.object({ messages: z.array(chatMessageInput).min(1).max(16) }))
      .mutation(async ({ input }) => {
        const emptySuggestions: string[] = [];
        let layer: Awaited<ReturnType<typeof getFaturamentoAnalytics>>;
        try {
          layer = await getFaturamentoAnalytics();
          if (!layer.rows.length) return { content: "A aba tabelaFaturamento não contém registros válidos para consultar.", suggestions: emptySuggestions };
        } catch (error) {
          console.error("[Chat] Falha ao preparar a base do Google Sheets:", error);
          return { content: "Não consegui consultar a planilha agora. Tente novamente mais tarde ou avise o administrador.", suggestions: emptySuggestions };
        }

        const latestQuestion = input.messages.at(-1)?.content || "";
        const previousQuestion = input.messages.slice(0, -1).reverse().find((message) => message.role === "user")?.content;
        const isContinuation = /^(?:e\s+)?(?:em|no ano|no m[eê]s|por|e para|e no)\b/i.test(latestQuestion.trim());
        const question = isContinuation && previousQuestion ? `${previousQuestion} ${latestQuestion}` : latestQuestion;
        const capabilities = {
          availableMetrics: layer.availableMetrics,
          availableDimensions: layer.dimensions,
          indexes: layer.indexes,
          missingMetricRows: layer.missingMetricRows,
        };
        const queryRows = layer.rows as unknown as Record<string, unknown>[];
        const query = queryPublishedBase(question, queryRows, layer.sourceVersion, capabilities);
        const suggestions = buildChatSuggestions(question, query, CHAT_BUSINESS_DICTIONARY, queryRows, capabilities);
        return { content: formatChatResponse(query, layer), suggestions };
      }),
  }),
  cemag: router({
    sharedBase: protectedProcedure.query(() => getGoogleSheetBase()),
    companySettings: protectedProcedure.query(() => getCompanySettings()),
    saveCompanySettings: adminProcedure
      .input(companySettingsInput)
      .mutation(async ({ input }) => {
        try {
          return await saveCompanySettings(input);
        } catch (error) {
          console.error("[CompanySettings] Falha ao salvar calendÃ¡rio/metas no Google Sheets:", error);
          throw new Error("NÃ£o foi possÃ­vel salvar. Verifique se a conta de serviÃ§o do Google tem permissÃ£o de editor na planilha.");
        }
      }),
    sharedBaseRows: protectedProcedure
      .input(z.object({ version: z.string().min(1).max(180), offset: z.number().int().min(0), limit: z.number().int().min(1).max(1000) }))
      .query(({ input }) => getGoogleSheetPage(input.version, input.offset, input.limit)),
    fatoresExternos: protectedProcedure
      .input(z.object({
        dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        cidade: z.string().min(1).max(120),
        uf: z.string().max(2).optional(),
        localidades: z.array(z.object({ cidade: z.string().min(1).max(120), uf: z.string().max(2).optional() })).max(40).optional(),
        descricaoAbrangencia: z.string().max(180).optional(),
        tipoAbrangencia: z.enum(["cidade", "clientes", "uf", "regiao", "brasil"]).optional(),
        ufsAbrangencia: z.array(z.string().length(2)).max(27).optional(),
        regiaoAbrangencia: z.string().max(40).optional(),
      }))
      .query(async ({ input }) => {
        const result = await obterFatoresExternos(input);
        try {
          await upsertExternalSnapshot({ cidade: input.cidade, uf: input.uf || null, payload: JSON.stringify({ input, result }) });
        } catch (error) {
          console.warn("[ExternalFactors] Não foi possível persistir o snapshot:", error);
        }
        return result;
      }),
  }),
});

export type AppRouter = typeof appRouter;
