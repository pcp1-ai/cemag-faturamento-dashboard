import { describe, expect, it } from "vitest";
import { extrairTermoModelo, selecionarUltimasCargas, type UltimaCarga } from "./routers";

const carga = (data_movimento: string, pedido: string, produto = "CBHM5000 GR SS RD P750(I) M17") : UltimaCarga => ({
  produto, tipo_produto: "Carreta", data_movimento, pedido, quantidade: 1, faturamento: 1000,
  cliente: "Cliente teste", cidade: "Fortaleza", uf: "CE", representante: "Sônia",
  tipo_venda: "V ProdPrópria p Consumo",
});

describe("Assistente - últimas cargas", () => {
  const indice = {
    "CBHM5000 GR SS RD P750(I) M17": [
      carga("2026-10-04", "100"),
      carga("2026-11-12", "101"),
      carga("2026-11-03", "102"),
    ],
  };

  it("extrai o modelo em formas naturais", () => {
    expect(extrairTermoModelo("Quais foram as últimas cargas da carreta CBHM5000?")).toBe("cbhm5000");
    expect(extrairTermoModelo("o que saiu do modelo CBHM5000 em outubro de 2026?")).toBe("cbhm5000");
  });

  it("ordena por data de movimentação decrescente", () => {
    const resultado = selecionarUltimasCargas(indice, "últimas cargas da carreta CBHM5000");
    expect(resultado.cargas.map((item) => item.pedido)).toEqual(["101", "102", "100"]);
  });

  it("filtra mês e ano solicitados", () => {
    const resultado = selecionarUltimasCargas(indice, "o que saiu da CBHM5000 em outubro de 2026?");
    expect(resultado.cargas.map((item) => item.pedido)).toEqual(["100"]);
  });

  it("retorna vazio sem correspondência", () => {
    const resultado = selecionarUltimasCargas(indice, "últimas cargas da carreta INEXISTENTE");
    expect(resultado.cargas).toHaveLength(0);
  });
});
