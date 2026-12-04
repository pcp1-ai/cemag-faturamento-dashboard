import { describe, expect, it } from "vitest";
import { carregarBasePaginada } from "./baseLoader";

describe("carregarBasePaginada", () => {
  it("carrega todas as linhas em páginas e preserva a ordem das páginas", async () => {
    const progresso: number[] = [];
    const resultado = await carregarBasePaginada(
      2_501,
      async (offset, limit) => Array.from({ length: Math.min(limit, 2_501 - offset) }, (_, index) => ({ payload: String(offset + index) })),
      { pageSize: 1_000, concorrencia: 3, onProgress: (carregadas) => progresso.push(carregadas) },
    );

    expect(resultado).toHaveLength(2_501);
    expect(resultado[0]?.payload).toBe("0");
    expect(resultado.at(-1)?.payload).toBe("2500");
    expect(progresso.at(-1)).toBe(2_501);
  });

  it("limita cada chamada a mil linhas", async () => {
    const chamadas: Array<[number, number]> = [];
    await carregarBasePaginada(2_001, async (offset, limit) => {
      chamadas.push([offset, limit]);
      return Array.from({ length: Math.min(limit, 2_001 - offset) }, () => ({ payload: "ok" }));
    });

    expect(chamadas).toHaveLength(3);
    expect(chamadas.every(([, limit]) => limit <= 1_000)).toBe(true);
    expect(chamadas.map(([offset]) => offset).sort((a, b) => a - b)).toEqual([0, 1_000, 2_000]);
  });
});
