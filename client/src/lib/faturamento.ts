import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ResumoAgregado, TransacaoTratada } from "@shared/faturamentoData";
import { DEFAULT_COMPANY_SETTINGS, type CompanyCalendarSettings } from "@shared/companySettings";
import { countElapsedWorkingDaysInMonth, countWorkingDaysInMonth } from "./businessCalendar";
export * from "@shared/faturamentoData";
export function formatarMoeda(v: number | null | undefined): string {
  if (v === null || v === undefined || isNaN(v)) return "-";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

export function formatarInteiro(v: number | null | undefined): string {
  if (v === null || v === undefined || isNaN(v)) return "-";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v);
}

export function formatarPercentual(v: number | null | undefined): string {
  if (v === null || v === undefined || isNaN(v) || !isFinite(v)) return "-";
  return new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
}

export function valorCompactoMapa(valor: number): string {
  if (!valor || isNaN(valor) || valor <= 0) return "-";
  if (valor >= 1_000_000_000) {
    return `R$ ${(valor / 1_000_000_000).toFixed(1).replace(".", ",")} bi`;
  }
  if (valor >= 1_000_000) {
    return `R$ ${(valor / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  }
  if (valor >= 1_000) {
    return `R$ ${(valor / 1_000).toFixed(0).replace(".", ",")} mil`;
  }
  return formatarMoeda(valor);
}

export function valorResumido(v: number | null | undefined, comMoeda: boolean = false): string {
  if (v === null || v === undefined || isNaN(v)) return "-";
  const absV = Math.abs(v);
  const sinal = v < 0 ? "-" : "";
  const pref = comMoeda ? "R$ " : "";
  if (absV >= 1_000_000_000) {
    return `${sinal}${pref}${(absV / 1_000_000_000).toFixed(1).replace(".", ",")} bi`;
  }
  if (absV >= 1_000_000) {
    return `${sinal}${pref}${(absV / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  }
  if (absV >= 1_000) {
    return `${sinal}${pref}${(absV / 1_000).toFixed(1).replace(".", ",")} mil`;
  }
  return `${sinal}${pref}${absV.toFixed(0)}`;
}

export function agregar(
  dados: TransacaoTratada[],
  chaves: string[]
): ResumoAgregado[] {
  if (!dados.length) return [];

  const grupos = new Map<string, { transacoes: TransacaoTratada[]; chaveValores: Record<string, any> }>();

  for (const item of dados) {
    const k = chaves.map((c) => String((item as any)[c] ?? "")).join("___");
    if (!grupos.has(k)) {
      const chaveValores: Record<string, any> = {};
      for (const c of chaves) {
        chaveValores[c] = (item as any)[c];
      }
      grupos.set(k, { transacoes: [], chaveValores });
    }
    grupos.get(k)!.transacoes.push(item);
  }

  const resultado: ResumoAgregado[] = [];

  for (const entry of Array.from(grupos.values())) {
    const { transacoes, chaveValores } = entry;
    let faturamento = 0;
    let quantidade = 0;
    let quantidadeTicket = 0;
    let faturamentoTicket = 0;
    let linhasQtdNaoPositiva = 0;
    const pedidosSet = new Set<string>();
    const clientesSet = new Set<string>();

    for (const t of transacoes) {
      faturamento += t.faturamento;
      quantidade += t.quantidade;
      quantidadeTicket += t.quantidade_ticket;
      faturamentoTicket += t.faturamento_ticket;
      linhasQtdNaoPositiva += t.linhas_qtd_nao_positiva;
      if (t.pedido) pedidosSet.add(t.pedido);
      if (t.cliente) clientesSet.add(t.cliente);
    }

    const pedidos = pedidosSet.size;
    const clientes = clientesSet.size;
    const linhas = transacoes.length;
    const valorMedioPedido = pedidos > 0 ? faturamento / pedidos : 0;
    const ticketUnitarioCalc = quantidadeTicket > 0 ? faturamentoTicket / quantidadeTicket : 0;

    resultado.push({
      ...chaveValores,
      faturamento,
      quantidade,
      quantidade_ticket: quantidadeTicket,
      faturamento_ticket: faturamentoTicket,
      pedidos,
      linhas,
      clientes,
      ticket_unitario_calc: ticketUnitarioCalc,
      valor_medio_pedido: valorMedioPedido,
      linhas_qtd_nao_positiva: linhasQtdNaoPositiva,
    });
  }

  return resultado;
}

export function curvaAbc(
  dados: TransacaoTratada[],
  dimensao: string,
  metrica: string = "faturamento"
): any[] {
  if (!dados.length) return [];
  const resumo = agregar(dados, [dimensao]);
  resumo.sort((a, b) => ((b as any)[metrica] || 0) - ((a as any)[metrica] || 0));

  const total = resumo.reduce((sum, item) => sum + ((item as any)[metrica] || 0), 0);
  let acumulado = 0;

  return resumo.map((item, idx) => {
    const val = (item as any)[metrica] || 0;
    const part = total > 0 ? val / total : 0;
    acumulado += part;
    let classe = "C";
    if (acumulado <= 0.8 || idx === 0) {
      classe = "A";
    } else if (acumulado <= 0.95) {
      classe = "B";
    }
    return {
      ...item,
      participacao: part,
      participacao_acumulada: acumulado,
      classe_abc: classe,
    };
  });
}

export function classificarCarteiraClientes(
  dados: TransacaoTratada[],
  refDate?: Date
): any[] {
  if (!dados.length) return [];
  const baseValida = dados.filter((d) => d.quantidade_ticket > 0);
  if (!baseValida.length) return [];

  const ref = refDate ? refDate.getTime() : Math.max(...baseValida.map((d) => d.data_emissao.getTime()));

  const clientesMap = new Map<string, TransacaoTratada[]>();
  for (const d of baseValida) {
    if (!clientesMap.has(d.cliente)) clientesMap.set(d.cliente, []);
    clientesMap.get(d.cliente)!.push(d);
  }

  const linhas: any[] = [];

  for (const entry of Array.from(clientesMap.entries())) {
    const cliente = entry[0];
    const trans = entry[1];
    trans.sort((a: TransacaoTratada, b: TransacaoTratada) => a.data_emissao.getTime() - b.data_emissao.getTime());
    const primeira = trans[0].data_emissao;
    const ultima = trans[trans.length - 1].data_emissao;

    const datasUnicas: number[] = Array.from(
      new Set(trans.map((t: TransacaoTratada) => new Date(t.data_emissao.getFullYear(), t.data_emissao.getMonth(), t.data_emissao.getDate()).getTime()))
    ).sort((a: number, b: number) => a - b);

    const gaps: number[] = [];
    for (let i = 1; i < datasUnicas.length; i++) {
      gaps.push(Math.round((datasUnicas[i] - datasUnicas[i - 1]) / (1000 * 60 * 60 * 24)));
    }

    const intervaloMedio = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
    const ultimoGap = gaps.length ? gaps[gaps.length - 1] : null;

    const diasSemCompra = Math.max(0, Math.round((ref - ultima.getTime()) / (1000 * 60 * 60 * 24)));
    const diasDesdePrimeira = Math.max(0, Math.round((ref - primeira.getTime()) / (1000 * 60 * 60 * 24)));

    const limiarAtencao = Math.max(45, intervaloMedio ? intervaloMedio * 1.5 : 60);
    const limiarInativo = Math.max(90, intervaloMedio ? intervaloMedio * 2.5 : 90);

    const pedidosUnicos = new Set(trans.map((t: TransacaoTratada) => t.pedido)).size;
    const mesesUnicos = new Set(trans.map((t: TransacaoTratada) => t.ano_mes)).size;
    const faturamento = trans.reduce((s: number, t: TransacaoTratada) => s + t.faturamento, 0);
    const quantidade = trans.reduce((s: number, t: TransacaoTratada) => s + t.quantidade, 0);

    let status = "Compra única";
    if (diasSemCompra > limiarInativo) {
      status = "Inativo";
    } else if (diasSemCompra > limiarAtencao) {
      status = "Em atenção";
    } else if (ultimoGap !== null && ultimoGap >= 60 && diasSemCompra <= 45) {
      status = "Recuperado";
    } else if (diasDesdePrimeira <= 45) {
      status = "Novo";
    } else if (pedidosUnicos >= 2) {
      status = "Recorrente";
    }

    const ult = trans[trans.length - 1];

    linhas.push({
      cliente,
      primeira_compra: primeira.toLocaleDateString("pt-BR"),
      ultima_compra: ultima.toLocaleDateString("pt-BR"),
      dias_sem_compra: diasSemCompra,
      pedidos: pedidosUnicos,
      meses_com_compra: mesesUnicos,
      faturamento,
      quantidade,
      intervalo_medio_dias: intervaloMedio ? Math.round(intervaloMedio) : "-",
      status,
      representante: ult.representante,
      uf: ult.uf,
      regiao: ult.regiao,
    });
  }

  linhas.sort((a, b) => b.faturamento - a.faturamento);
  return linhas;
}

export function dreAproximada(dados: TransacaoTratada[], dimensoes: string[] = []): any[] {
  if (!dados.length) return [];

  if (!dimensoes.length) {
    let faturamento = 0;
    let custo = 0;
    let tributos = 0;
    let frete = 0;
    let acessorios = 0;

    for (const d of dados) {
      faturamento += d.faturamento;
      custo += d.custo;
      tributos += d.tributos_dre;
      frete += d.frete;
      acessorios += d.acessorios_dre;
    }

    const receitaLiquida = faturamento - tributos - frete - acessorios;
    const resultadoAprox = receitaLiquida - custo;
    const margem = faturamento > 0 ? resultadoAprox / faturamento : 0;

    return [
      {
        faturamento,
        custo,
        tributos,
        frete,
        acessorios,
        receita_liquida_aprox: receitaLiquida,
        resultado_aprox: resultadoAprox,
        margem_aprox_pct: margem,
      },
    ];
  }

  const mapa = new Map<string, any>();
  for (const d of dados) {
    const k = dimensoes.map((c) => String((d as any)[c] ?? "")).join("___");
    if (!mapa.has(k)) {
      const obj: any = {};
      for (const c of dimensoes) obj[c] = (d as any)[c];
      obj.faturamento = 0;
      obj.custo = 0;
      obj.tributos = 0;
      obj.frete = 0;
      obj.acessorios = 0;
      mapa.set(k, obj);
    }
    const item = mapa.get(k);
    item.faturamento += d.faturamento;
    item.custo += d.custo;
    item.tributos += d.tributos_dre;
    item.frete += d.frete;
    item.acessorios += d.acessorios_dre;
  }

  const res = Array.from(mapa.values()).map((row) => {
    const receitaLiquida = row.faturamento - row.tributos - row.frete - row.acessorios;
    const resultadoAprox = receitaLiquida - row.custo;
    const margem = row.faturamento > 0 ? resultadoAprox / row.faturamento : 0;
    return {
      ...row,
      receita_liquida_aprox: receitaLiquida,
      resultado_aprox: resultadoAprox,
      margem_aprox_pct: margem,
    };
  });

  res.sort((a, b) => b.resultado_aprox - a.resultado_aprox);
  return res;
}

export function compararPeriodos(
  dados: TransacaoTratada[],
  inicioA: Date,
  fimA: Date,
  inicioB: Date,
  fimB: Date,
  dimensao: string,
  metrica: string = "faturamento"
): { resumo: any; detalhe: any[] } {
  const tIniA = inicioA.getTime();
  const tFimA = fimA.getTime();
  const tIniB = inicioB.getTime();
  const tFimB = fimB.getTime();

  const dadosA = dados.filter((d) => d.data_emissao.getTime() >= tIniA && d.data_emissao.getTime() <= tFimA);
  const dadosB = dados.filter((d) => d.data_emissao.getTime() >= tIniB && d.data_emissao.getTime() <= tFimB);

  const calcTotal = (itens: TransacaoTratada[]) => {
    if (metrica === "pedidos") return new Set(itens.map((d) => d.pedido)).size;
    if (metrica === "clientes") return new Set(itens.map((d) => d.cliente)).size;
    return itens.reduce((s, d) => s + ((d as any)[metrica] || 0), 0);
  };

  const valorA = calcTotal(dadosA);
  const valorB = calcTotal(dadosB);
  const varAbs = valorB - valorA;
  const varPct = valorA !== 0 ? varAbs / valorA : 0;

  const agrecA = agregar(dadosA, [dimensao]);
  const agrecB = agregar(dadosB, [dimensao]);

  const mapA = new Map<string, number>();
  const mapB = new Map<string, number>();

  for (const item of agrecA) {
    const k = String((item as any)[dimensao]);
    const v = metrica === "pedidos" ? item.pedidos : metrica === "clientes" ? item.clientes : (item as any)[metrica];
    mapA.set(k, v);
  }
  for (const item of agrecB) {
    const k = String((item as any)[dimensao]);
    const v = metrica === "pedidos" ? item.pedidos : metrica === "clientes" ? item.clientes : (item as any)[metrica];
    mapB.set(k, v);
  }

  const todasChaves = Array.from(new Set([...Array.from(mapA.keys()), ...Array.from(mapB.keys())]));
  const detalhe: any[] = [];

  for (const ch of todasChaves) {
    const vA = mapA.get(ch) || 0;
    const vB = mapB.get(ch) || 0;
    const dAbs = vB - vA;
    const dPct = vA !== 0 ? dAbs / vA : 0;
    const contrib = varAbs !== 0 ? dAbs / varAbs : 0;

    detalhe.push({
      [dimensao]: ch,
      valor_a: vA,
      valor_b: vB,
      variacao_abs: dAbs,
      variacao_pct: dPct,
      contribuicao_variacao: contrib,
      impacto_abs: Math.abs(dAbs),
    });
  }

  detalhe.sort((a, b) => b.impacto_abs - a.impacto_abs);

  return {
    resumo: {
      valor_a: valorA,
      valor_b: valorB,
      variacao_abs: varAbs,
      variacao_pct: varPct,
      linhas_a: dadosA.length,
      linhas_b: dadosB.length,
    },
    detalhe,
  };
}

export function gerarAlertasComerciais(dados: TransacaoTratada[]): any[] {
  if (!dados.length) return [];
  const alertas: any[] = [];

  const abcCli = curvaAbc(dados, "cliente", "faturamento");
  const top10Fat = abcCli.slice(0, 10).reduce((s, c) => s + c.faturamento, 0);
  const totalFat = abcCli.reduce((s, c) => s + c.faturamento, 0);
  const concTop10 = totalFat > 0 ? top10Fat / totalFat : 0;

  if (concTop10 >= 0.5) {
    alertas.push({
      nivel: "Atenção",
      tipo: "Concentração",
      mensagem: `Os 10 maiores clientes concentram ${(concTop10 * 100).toFixed(1)}% do faturamento total.`,
      valor: concTop10,
      referencia: "Top 10 clientes",
    });
  }

  const carteira = classificarCarteiraClientes(dados);
  if (carteira.length) {
    const fatValores = carteira.map((c) => c.faturamento).sort((a, b) => a - b);
    const p80 = fatValores[Math.floor(fatValores.length * 0.8)] || 0;
    const risco = carteira.filter((c) => c.faturamento >= p80 && (c.status === "Em atenção" || c.status === "Inativo")).slice(0, 8);
    for (const r of risco) {
      alertas.push({
        nivel: r.status === "Inativo" ? "Crítico" : "Atenção",
        tipo: "Cliente em risco",
        mensagem: `${r.cliente} está ${r.dias_sem_compra} dias sem comprar e possui faturamento histórico de ${formatarMoeda(r.faturamento)}.`,
        valor: r.faturamento,
        referencia: r.cliente,
      });
    }
  }

  const dre = dreAproximada(dados);
  if (dre.length && dre[0].resultado_aprox < 0) {
    alertas.push({
      nivel: "Crítico",
      tipo: "Resultado aproximado",
      mensagem: `O resultado gerencial aproximado do período está negativo em ${formatarMoeda(dre[0].resultado_aprox)}.`,
      valor: dre[0].resultado_aprox,
      referencia: "Período filtrado",
    });
  }

  if (!alertas.length) {
    alertas.push({
      nivel: "Informativo",
      tipo: "Sem alertas fortes",
      mensagem: "Nenhuma regra automática ultrapassou os limiares críticos configurados.",
      valor: 0,
      referencia: "Período filtrado",
    });
  }

  return alertas;
}

export function exportarTabelaExcel(tabela: any[], nomeArquivo: string = "exportacao.xlsx", nomeAba: string = "Dados") {
  if (!tabela || !tabela.length) return;
  const ws = XLSX.utils.json_to_sheet(tabela);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, nomeAba.slice(0, 31));
  XLSX.writeFile(wb, nomeArquivo);
}

/** Exporta a trilha de auditoria: resumo dos indicadores + todas as linhas usadas no filtro atual. */
export function exportarAuditoriaExcel(
  linhas: any[],
  resumo: Array<{ indicador: string; valor: string | number }>,
  nomeArquivo: string = "auditoria_periodo_filtrado.xlsx"
) {
  if (!linhas || !linhas.length) return;
  const wb = XLSX.utils.book_new();
  const resumoWs = XLSX.utils.json_to_sheet(resumo);
  const linhasWs = XLSX.utils.json_to_sheet(linhas);
  XLSX.utils.book_append_sheet(wb, resumoWs, "Resumo dos números");
  XLSX.utils.book_append_sheet(wb, linhasWs, "Linhas filtradas");
  XLSX.writeFile(wb, nomeArquivo);
}

export function exportarTabelaCsv(tabela: any[], nomeArquivo: string = "exportacao.csv") {
  if (!tabela || !tabela.length) return;
  const csv = Papa.unparse(tabela, { delimiter: ";" });
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", nomeArquivo);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}


export function concentracaoTop(tabela: any[], metrica: string = "faturamento") {
  if (!tabela.length) return { top_5: 0, top_10: 0, top_20: 0 };
  const total = tabela.reduce((s: number, row: any) => s + (Number(row[metrica]) || 0), 0);
  if (!total) return { top_5: 0, top_10: 0, top_20: 0 };
  return {
    top_5: tabela.slice(0, 5).reduce((s: number, row: any) => s + (Number(row[metrica]) || 0), 0) / total,
    top_10: tabela.slice(0, 10).reduce((s: number, row: any) => s + (Number(row[metrica]) || 0), 0) / total,
    top_20: tabela.slice(0, 20).reduce((s: number, row: any) => s + (Number(row[metrica]) || 0), 0) / total,
  };
}

export function mixClientes(dados: TransacaoTratada[]): any[] {
  const positivos = dados.filter((d) => d.quantidade_ticket > 0);
  const mapa = new Map<string, TransacaoTratada[]>();
  for (const d of positivos) {
    if (!mapa.has(d.cliente)) mapa.set(d.cliente, []);
    mapa.get(d.cliente)!.push(d);
  }
  return Array.from(mapa.entries()).map(([cliente, rows]) => {
    const familias = new Set(rows.map((d) => d.familia)).size;
    const produtos = new Set(rows.map((d) => d.produto)).size;
    const faturamento = rows.reduce((s, d) => s + d.faturamento, 0);
    return {
      cliente,
      familias,
      produtos,
      faturamento,
      quantidade: rows.reduce((s, d) => s + d.quantidade, 0),
      pedidos: new Set(rows.map((d) => d.pedido)).size,
      ultima_compra: rows.reduce((max, d) => Math.max(max, d.data_emissao.getTime()), 0),
      faturamento_por_familia: familias ? faturamento / familias : 0,
    };
  }).sort((a, b) => a.familias - b.familias || b.faturamento - a.faturamento);
}

export function oportunidadesCrossSell(dados: TransacaoTratada[], cliente: string, nivel: "familia" | "produto" = "familia", topN = 15): any[] {
  const positivos = dados.filter((d) => d.quantidade_ticket > 0);
  const totalClientes = Math.max(new Set(positivos.map((d) => d.cliente)).size, 1);
  const comprados = new Set(positivos.filter((d) => d.cliente === cliente).map((d) => String((d as any)[nivel])));
  const mapa = new Map<string, { clientes: Set<string>; faturamento: number; quantidade: number }>();
  for (const d of positivos) {
    const item = String((d as any)[nivel]);
    if (!mapa.has(item)) mapa.set(item, { clientes: new Set(), faturamento: 0, quantidade: 0 });
    const v = mapa.get(item)!;
    v.clientes.add(d.cliente);
    v.faturamento += d.faturamento_ticket;
    v.quantidade += d.quantidade_ticket;
  }
  return Array.from(mapa.entries())
    .filter(([item]) => !comprados.has(item))
    .map(([item, v]) => ({
      item,
      clientes_compradores: v.clientes.size,
      penetracao_clientes: v.clientes.size / totalClientes,
      faturamento_global: v.faturamento,
      quantidade_global: v.quantidade,
    }))
    .sort((a, b) => b.clientes_compradores - a.clientes_compradores || b.faturamento_global - a.faturamento_global)
    .slice(0, topN);
}

export function paresCompradosJuntos(dados: TransacaoTratada[], nivel: "familia" | "produto" = "familia", topN = 30): any[] {
  const positivos = dados.filter((d) => d.quantidade_ticket > 0);
  const pares = new Map<string, { pedidos: Set<string>; clientes: Set<string> }>();
  const porPedido = new Map<string, TransacaoTratada[]>();
  for (const d of positivos) {
    const key = `${d.cliente}::${d.pedido}`;
    if (!porPedido.has(key)) porPedido.set(key, []);
    porPedido.get(key)!.push(d);
  }
  for (const [pedidoKey, rows] of porPedido.entries()) {
    const itens = Array.from(new Set(rows.map((d) => String((d as any)[nivel])))).sort();
    for (let i = 0; i < itens.length; i++) {
      for (let j = i + 1; j < itens.length; j++) {
        const key = `${itens[i]}|||${itens[j]}`;
        if (!pares.has(key)) pares.set(key, { pedidos: new Set(), clientes: new Set() });
        const v = pares.get(key)!;
        v.pedidos.add(pedidoKey);
        v.clientes.add(rows[0].cliente);
      }
    }
  }
  return Array.from(pares.entries()).map(([key, v]) => {
    const [item_a, item_b] = key.split("|||");
    return { item_a, item_b, pedidos_juntos: v.pedidos.size, clientes_juntos: v.clientes.size };
  }).sort((a, b) => b.pedidos_juntos - a.pedidos_juntos || b.clientes_juntos - a.clientes_juntos).slice(0, topN);
}

export function precoMedioPorItem(dados: TransacaoTratada[], nivel: "produto" | "familia" = "produto"): any[] {
  const positivos = dados.filter((d) => d.quantidade_ticket > 0);
  const mapa = new Map<string, TransacaoTratada[]>();
  for (const d of positivos) {
    const key = String((d as any)[nivel]);
    if (!mapa.has(key)) mapa.set(key, []);
    mapa.get(key)!.push(d);
  }
  return Array.from(mapa.entries()).map(([item, rows]) => {
    const quantidade = rows.reduce((s, d) => s + d.quantidade_ticket, 0);
    const faturamento = rows.reduce((s, d) => s + d.faturamento_ticket, 0);
    return { [nivel]: item, quantidade, faturamento, clientes: new Set(rows.map((d) => d.cliente)).size, pedidos: new Set(rows.map((d) => d.pedido)).size, preco_medio: quantidade ? faturamento / quantidade : 0 };
  }).sort((a, b) => b.faturamento - a.faturamento);
}

export function desviosPreco(dados: TransacaoTratada[], nivel: "produto" | "familia" = "produto", parceiro: "cliente" | "representante" = "cliente", limiarPct = 0.15): any[] {
  const positivos = dados.filter((d) => d.quantidade_ticket > 0);
  const geral = new Map<string, { fat: number; qtd: number }>();
  const grupos = new Map<string, { fat: number; qtd: number; pedidos: Set<string> }>();
  for (const d of positivos) {
    const item = String((d as any)[nivel]);
    const part = String((d as any)[parceiro]);
    if (!geral.has(item)) geral.set(item, { fat: 0, qtd: 0 });
    geral.get(item)!.fat += d.faturamento_ticket;
    geral.get(item)!.qtd += d.quantidade_ticket;
    const k = `${item}|||${part}`;
    if (!grupos.has(k)) grupos.set(k, { fat: 0, qtd: 0, pedidos: new Set() });
    const g = grupos.get(k)!;
    g.fat += d.faturamento_ticket;
    g.qtd += d.quantidade_ticket;
    g.pedidos.add(d.pedido);
  }
  return Array.from(grupos.entries()).map(([k, g]) => {
    const [item, part] = k.split("|||");
    const base = geral.get(item)!;
    const precoItem = base.qtd ? base.fat / base.qtd : 0;
    const precoGrupo = g.qtd ? g.fat / g.qtd : 0;
    return { [nivel]: item, [parceiro]: part, faturamento: g.fat, quantidade: g.qtd, pedidos: g.pedidos.size, preco_medio_grupo: precoGrupo, preco_medio_item: precoItem, desvio_pct: precoItem ? precoGrupo / precoItem - 1 : 0 };
  }).filter((r) => Math.abs(r.desvio_pct) >= limiarPct).sort((a, b) => Math.abs(b.desvio_pct) - Math.abs(a.desvio_pct) || b.faturamento - a.faturamento);
}

export function resumoDiarioInteligencia(dados: TransacaoTratada[]): any[] {
  const mapa = new Map<string, TransacaoTratada[]>();
  for (const d of dados) {
    const key = d.data_emissao.toISOString().slice(0, 10);
    if (!mapa.has(key)) mapa.set(key, []);
    mapa.get(key)!.push(d);
  }
  return Array.from(mapa.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([data, rows]) => {
    const dt = new Date(`${data}T00:00:00`);
    return { data, faturamento: rows.reduce((s, d) => s + d.faturamento, 0), quantidade: rows.reduce((s, d) => s + d.quantidade, 0), pedidos: new Set(rows.map((d) => d.pedido)).size, clientes: new Set(rows.map((d) => d.cliente)).size, dia_semana_num: dt.getDay() === 0 ? 6 : dt.getDay() - 1, dia_semana: rows[0].dia_semana, dia_mes: dt.getDate(), ano: dt.getFullYear(), mes_num: dt.getMonth() + 1, ano_mes: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}` };
  });
}

export function painelRepresentantesInteligencia(dados: TransacaoTratada[], carteira: any[] = []): any[] {
  const res = agregar(dados, ["representante"]);
  return res.map((row) => {
    const clientesRep = new Set(dados.filter((d) => d.representante === row.representante).map((d) => d.cliente));
    const concentracao = Array.from(new Map(dados.filter((d) => d.representante === row.representante).map((d) => [d.cliente, d.faturamento])).entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).reduce((s, x) => s + x[1], 0);
    const clientesTotal = dados.filter((d) => d.representante === row.representante).reduce((s, d) => s + d.faturamento, 0);
    const car = carteira.filter((c) => c.representante === row.representante);
    return { ...row, clientes_ativos: car.filter((c) => !["Em atenção", "Inativo"].includes(c.status)).length || clientesRep.size, clientes_atencao: car.filter((c) => c.status === "Em atenção").length, clientes_inativos: car.filter((c) => c.status === "Inativo").length, concentracao_top5_clientes: clientesTotal ? concentracao / clientesTotal : 0 };
  }).sort((a, b) => b.faturamento - a.faturamento);
}

export function movimentoClientesMes(dados: TransacaoTratada[], ano: number, mes: number) {
  const inicio = new Date(ano, mes - 1, 1).getTime();
  const fim = new Date(ano, mes, 0, 23, 59, 59).getTime();
  const anteriorInicio = new Date(ano, mes - 2, 1).getTime();
  const anteriorFim = inicio - 1;
  const atuais = new Set(dados.filter((d) => d.data_emissao.getTime() >= inicio && d.data_emissao.getTime() <= fim).map((d) => d.cliente));
  const anteriores = new Set(dados.filter((d) => d.data_emissao.getTime() >= anteriorInicio && d.data_emissao.getTime() <= anteriorFim).map((d) => d.cliente));
  const historicos = new Set(dados.filter((d) => d.data_emissao.getTime() < inicio).map((d) => d.cliente));
  const novos = Array.from(atuais).filter((c) => !historicos.has(c));
  const recorrentes = Array.from(atuais).filter((c) => anteriores.has(c));
  const recuperados = Array.from(atuais).filter((c) => historicos.has(c) && !anteriores.has(c) && dados.filter((d) => d.cliente === c && d.data_emissao.getTime() < inicio).some((d) => inicio - d.data_emissao.getTime() >= 45 * 86400000));
  const perdidos = Array.from(anteriores).filter((c) => !atuais.has(c));
  return { novos, recorrentes, recuperados, perdidos, ativos_mes: Array.from(atuais) };
}

export function fechamentoMensalInteligencia(dados: TransacaoTratada[], ano: number, mes: number) {
  const inicio = new Date(ano, mes - 1, 1).getTime();
  const fim = new Date(ano, mes, 0, 23, 59, 59).getTime();
  const anteriorInicio = new Date(ano, mes - 2, 1).getTime();
  const anteriorFim = inicio - 1;
  const atual = dados.filter((d) => d.data_emissao.getTime() >= inicio && d.data_emissao.getTime() <= fim);
  const anterior = dados.filter((d) => d.data_emissao.getTime() >= anteriorInicio && d.data_emissao.getTime() <= anteriorFim);
  const faturamento = atual.reduce((s, d) => s + d.faturamento, 0);
  const fatAnt = anterior.reduce((s, d) => s + d.faturamento, 0);
  const pedidos = new Set(atual.map((d) => d.pedido)).size;
  return {
    resumo: atual.length ? { faturamento, faturamento_anterior: fatAnt, variacao_faturamento_abs: faturamento - fatAnt, variacao_faturamento_pct: fatAnt ? faturamento / fatAnt - 1 : 0, quantidade: atual.reduce((s, d) => s + d.quantidade, 0), pedidos, clientes: new Set(atual.map((d) => d.cliente)).size, ticket_unitario: atual.reduce((s, d) => s + d.quantidade, 0) ? faturamento / atual.reduce((s, d) => s + d.quantidade, 0) : 0, valor_medio_pedido: pedidos ? faturamento / pedidos : 0 } : {},
    movimentos: movimentoClientesMes(dados, ano, mes),
    top_clientes: agregar(atual, ["cliente"]).sort((a, b) => b.faturamento - a.faturamento).slice(0, 20),
    top_produtos: agregar(atual, ["produto"]).sort((a, b) => b.faturamento - a.faturamento).slice(0, 20),
    dre: dreAproximada(atual),
  };
}

export function tabelaExportacaoPronta(dados: TransacaoTratada[], tipo: string): any[] {
  if (tipo === "Faturamento diário") return agregar(dados, ["data_str"]).sort((a, b) => String(a.data_str).localeCompare(String(b.data_str)));
  if (tipo === "Resumo mensal") return agregar(dados, ["ano", "mes_num", "mes", "ano_mes"]).sort((a, b) => String(a.ano_mes).localeCompare(String(b.ano_mes)));
  if (tipo === "Resumo trimestral") return agregar(dados, ["ano", "trimestre"]).sort((a, b) => `${a.ano}${a.trimestre}`.localeCompare(`${b.ano}${b.trimestre}`));
  if (tipo === "Resumo anual") return agregar(dados, ["ano"]).sort((a, b) => a.ano - b.ano);
  if (tipo === "Por família") return agregar(dados, ["familia"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por produto/carreta") return agregar(dados, ["produto", "familia", "categoria_produto", "descricao_generica"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por cliente") return agregar(dados, ["cliente", "cliente_base", "cidade", "uf", "regiao", "representante"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por representante") return agregar(dados, ["representante"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por região / UF / cidade") return agregar(dados, ["regiao", "uf", "cidade"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por forma de venda") return agregar(dados, ["tipo_venda"]).sort((a, b) => b.faturamento - a.faturamento);
  if (tipo === "Por lista de preço") return agregar(dados, ["lista_preco_uf"]).sort((a, b) => b.faturamento - a.faturamento);
  return dados;
}

export function gerarExportacaoPersonalizada(dados: TransacaoTratada[], granularidade: string, metrica: string, dimensao?: string, comparativo = false): any[] {
  const metricMap: Record<string, string> = { Faturamento: "faturamento", Quantidade: "quantidade", Pedidos: "pedidos", Clientes: "clientes", "Ticket unitário": "ticket_unitario_calc", "Valor médio por pedido": "valor_medio_pedido" };
  const metricCol = metricMap[metrica] || "faturamento";
  if (!dados.length) return [];
  let keys: string[] = [];
  if (granularidade === "Diário") keys = ["data_str", ...(dimensao ? [dimensao] : [])];
  else if (granularidade === "Semanal") keys = ["ano", "semestre", ...(dimensao ? [dimensao] : [])];
  else if (granularidade === "Mensal") keys = ["ano", "mes_num", "mes", "ano_mes", ...(dimensao ? [dimensao] : [])];
  else if (granularidade === "Trimestral") keys = ["ano", "trimestre", ...(dimensao ? [dimensao] : [])];
  else keys = ["ano", ...(dimensao ? [dimensao] : [])];
  const base = agregar(dados, keys).map((row: any) => ({ ...row, metrica: row[metricCol] }));
  if (!comparativo || !dimensao || !["Mensal", "Anual"].includes(granularidade)) return base;
  const pivot = new Map<string, any>();
  for (const row of base) {
    const key = granularidade === "Mensal" ? `${row.mes_num}|||${row[dimensao]}` : String(row[dimensao]);
    if (!pivot.has(key)) pivot.set(key, { [dimensao]: row[dimensao], ...(granularidade === "Mensal" ? { mes: row.mes } : {}) });
    pivot.get(key)[String(row.ano)] = row[metricCol];
  }
  return Array.from(pivot.values());
}


export interface PrevisaoMensal {
  ano_mes: string;
  mes_num: number;
  realizado: number | null;
  realizado_parcial?: number | null;
  estimativa_fechamento?: number | null;
  previsao_retroativa?: number | null;
  conservador_retroativo?: number | null;
  otimista_retroativo?: number | null;
  erro_retroativo?: number | null;
  referencia_historica_mes?: number | null;
  dias_decorridos?: number | null;
  dias_periodo?: number | null;
  mes_vigente?: boolean;
  previsao: number | null;
  conservador?: number | null;
  otimista?: number | null;
  tipo: "Histórico" | "Previsão";
}

export type FatorExternoPrevisao = {
  ano_mes: string;
  selic_media_pct?: number | null;
  chuva_mm?: number | null;
  credito_rural_brl?: number | null;
  anfavea_atacado?: number | null;
  anfavea_varejo?: number | null;
  anfavea_exportacao?: number | null;
};

export type ModeloPrevisaoSelecionado = "automatico" | "tcc_hibrido" | "cemag_adaptativo";

function valorMensalPrevisao(rows: TransacaoTratada[], metrica: string): number {
  if (metrica === "Quantidade") return rows.reduce((s, d) => s + d.quantidade, 0);
  if (metrica === "Pedidos") return new Set(rows.map((d) => d.pedido)).size;
  if (metrica === "Clientes") return new Set(rows.map((d) => d.cliente)).size;
  const faturamento = rows.reduce((s, d) => s + d.faturamento, 0);
  if (metrica === "Ticket unitário") {
    const quantidade = rows.reduce((s, d) => s + d.quantidade, 0);
    return quantidade ? faturamento / quantidade : 0;
  }
  if (metrica === "Valor médio por pedido") {
    const pedidos = new Set(rows.map((d) => d.pedido)).size;
    return pedidos ? faturamento / pedidos : 0;
  }
  return faturamento;
}

function previsaoTendenciaSazonal(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number): number {
  const treino = valores.slice(0, tamanhoTreino);
  const janela = treino.slice(-Math.min(24, treino.length));
  if (!janela.length) return 0;
  const media = janela.reduce((sum, value) => sum + value, 0) / janela.length;
  const xs = janela.map((_, index) => index + 1);
  const xbar = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const ybar = media;
  const den = xs.reduce((sum, value) => sum + (value - xbar) ** 2, 0) || 1;
  const slope = xs.reduce((sum, value, index) => sum + (value - xbar) * (janela[index] - ybar), 0) / den;
  const intercept = ybar - slope * xbar;
  const sazonais = chaves.slice(0, tamanhoTreino).reduce((acc, chave, index) => {
    if (Number(chave.split("-")[1]) === mesAlvo) acc.push(valores[index]);
    return acc;
  }, [] as number[]);
  const fatorSazonal = sazonais.length && media > 0 ? (sazonais.reduce((sum, value) => sum + value, 0) / sazonais.length) / media : 1;
  return Math.max(0, (intercept + slope * (janela.length + 1)) * fatorSazonal);
}

function previsaoSazonalIngenua(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number): number | null {
  const anteriores = chaves.slice(0, tamanhoTreino).reduce((acc, chave, index) => {
    if (Number(chave.split("-")[1]) === mesAlvo) acc.push(valores[index]);
    return acc;
  }, [] as number[]).slice(-3);
  return anteriores.length ? anteriores.reduce((sum, value) => sum + value, 0) / anteriores.length : null;
}

function selecionarPesoSazonal(chaves: string[], valores: number[], tamanhoTreino: number): number {
  const pesos = [0, 0.25, 0.5, 0.75, 1];
  const inicio = Math.max(6, tamanhoTreino - 12);
  let melhorPeso = 0;
  let melhorWape = Number.POSITIVE_INFINITY;
  for (const peso of pesos) {
    let erro = 0;
    let realizado = 0;
    for (let i = inicio; i < tamanhoTreino; i++) {
      const mesAlvo = Number(chaves[i].split("-")[1]);
      const tendencia = previsaoTendenciaSazonal(chaves, valores, i, mesAlvo);
      const sazonal = previsaoSazonalIngenua(chaves, valores, i, mesAlvo);
      const previsto = Math.max(0, tendencia * (1 - peso) + (sazonal == null ? tendencia : sazonal) * peso);
      erro += Math.abs(valores[i] - previsto);
      realizado += Math.abs(valores[i]);
    }
    const wape = realizado ? erro / realizado : Number.POSITIVE_INFINITY;
    if (wape < melhorWape) {
      melhorWape = wape;
      melhorPeso = peso;
    }
  }
  return melhorPeso;
}

type ModeloPrevisao = "tendencia_sazonal" | "sazonal_ingenua" | "media_recente" | "media_ponderada";

type ParametrosCemag = { modo: "intermitente" | "regular"; alpha: number; fatoresSazonais: number[] };

function mediana(valores: number[]): number {
  if (!valores.length) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

function estimarFatoresSazonaisRobustos(chaves: string[], valores: number[], tamanhoTreino: number): number[] {
  const treino = valores.slice(0, tamanhoTreino);
  const janela = treino.slice(-Math.min(36, treino.length));
  const fatores = Array.from({ length: 12 }, (_, mes) => {
    const amostras = janela.flatMap((valor, indice) => Number(chaves[tamanhoTreino - janela.length + indice]?.split("-")[1]) === mes + 1 ? [valor] : []);
    const nivel = mediana(janela.filter((valor) => valor > 0));
    if (amostras.length < 2 || nivel <= 0) return 1;
    const bruto = mediana(amostras) / nivel;
    // Shrinkage: poucos anos não devem criar picos sazonais artificiais.
    const confianca = Math.min(0.75, amostras.length / 4);
    return Math.max(0.65, Math.min(1.5, 1 + (bruto - 1) * confianca));
  });
  const media = fatores.reduce((soma, valor) => soma + valor, 0) / fatores.length || 1;
  return fatores.map((valor) => valor / media);
}

function estimarParametrosCemag(chaves: string[], valores: number[], tamanhoTreino: number): ParametrosCemag {
  const inicioJanela = Math.max(0, tamanhoTreino - 24);
  const janela = valores.slice(inicioJanela, tamanhoTreino);
  const positivos = janela.filter((valor) => valor > 0);
  const proporcaoZeros = janela.length ? (janela.length - positivos.length) / janela.length : 1;
  const intermitente = janela.length >= 12 && positivos.length >= 4 && proporcaoZeros >= 0.35;
  const fatoresSazonais = estimarFatoresSazonaisRobustos(chaves, valores, tamanhoTreino);
  if (!intermitente) {
    return { modo: "regular", alpha: 0.2, fatoresSazonais };
  }
  // Seleciona o alpha pelo WAPE em previsões de um passo, sem usar o alvo no ajuste.
  const alphas = [0.1, 0.2, 0.3, 0.5];
  let melhorAlpha = 0.2;
  let melhorErro = Number.POSITIVE_INFINITY;
  for (const alpha of alphas) {
    let erro = 0; let realizado = 0; let pontos = 0;
    const inicioTeste = Math.max(inicioJanela + 6, tamanhoTreino - 12);
    for (let alvo = inicioTeste; alvo < tamanhoTreino; alvo++) {
      const previsto = crostonSba(valores.slice(Math.max(0, alvo - 24), alvo), alpha);
      if (previsto == null) continue;
      erro += Math.abs(valores[alvo] - previsto);
      realizado += Math.abs(valores[alvo]);
      if (valores[alvo] > 0) pontos++;
    }
    const wape = pontos >= 2 && realizado > 0 ? erro / realizado : Number.POSITIVE_INFINITY;
    if (wape < melhorErro) { melhorErro = wape; melhorAlpha = alpha; }
  }
  return { modo: "intermitente", alpha: melhorAlpha, fatoresSazonais };
}

function crostonSba(valores: number[], alpha: number): number | null {
  const primeiroIndice = valores.findIndex((valor) => valor > 0);
  if (primeiroIndice < 0) return 0;
  let demanda = valores[primeiroIndice];
  let intervalo = primeiroIndice + 1;
  let ultimoIndice = primeiroIndice;
  for (let i = ultimoIndice + 1; i < valores.length; i++) {
    if (valores[i] <= 0) continue;
    const distancia = i - ultimoIndice;
    demanda = alpha * valores[i] + (1 - alpha) * demanda;
    intervalo = alpha * distancia + (1 - alpha) * intervalo;
    ultimoIndice = i;
  }
  return intervalo > 0 ? Math.max(0, (1 - alpha / 2) * demanda / intervalo) : 0;
}

function preverCemagAdaptativo(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number, parametros?: ParametrosCemag, horizontePasso = 1): number {
  const p = parametros ?? estimarParametrosCemag(chaves, valores, tamanhoTreino);
  if (p.modo === "intermitente") return crostonSba(valores.slice(Math.max(0, tamanhoTreino - 24), tamanhoTreino), p.alpha) ?? 0;
  const inicio = Math.max(0, tamanhoTreino - 24);
  const janela = valores.slice(inicio, tamanhoTreino);
  const desazonalizados = janela.map((valor, indice) => valor / Math.max(0.65, p.fatoresSazonais[Number(chaves[inicio + indice]?.split("-")[1]) - 1] || 1));
  const nivel = mediana(desazonalizados.slice(-12));
  const inclinacoes: number[] = [];
  for (let i = 0; i < desazonalizados.length; i++) for (let j = i + 1; j < desazonalizados.length; j++) inclinacoes.push((desazonalizados[j] - desazonalizados[i]) / (j - i));
  const slope = mediana(inclinacoes);
  const passos = Math.max(1, horizontePasso);
  const fatorAmortecimento = 0.8;
  const somaAmortecida = Array.from({ length: passos }, (_, indice) => slope * (indice + 1) * Math.pow(fatorAmortecimento, indice)).reduce((soma, valor) => soma + valor, 0);
  return Math.max(0, (nivel + somaAmortecida) * (p.fatoresSazonais[mesAlvo - 1] || 1));
}

type VariavelExternaPrevisao = "selic_media_pct" | "chuva_mm" | "credito_rural_brl" | "anfavea_atacado" | "anfavea_varejo" | "anfavea_exportacao";

function resolverFatoresExternos(meses: FatorExternoPrevisao[] = []) {
  return new Map(meses.map((item) => [item.ano_mes, item]));
}

function regressaoRidge(xTreino: number[][], alvos: number[], linhaFutura: number[]): number | null {
  if (xTreino.length < 8 || xTreino.length !== alvos.length || !linhaFutura.length || xTreino.some((row) => row.length !== linhaFutura.length)) return null;
  const colunas = linhaFutura.length + 1;
  // Normaliza as colunas para que escala de chuva, Selic e unidades não distorça o ajuste.
  const linhas: number[][] = [];
  for (let i = 0; i < xTreino.length; i++) {
    const x = [1, ...xTreino[i]];
    linhas.push(x);
  }
  // A regressão é calculada com as matrizes do conjunto de treino; nenhuma estatística usa meses futuros.
  const mediasX = Array.from({ length: colunas }, (_, coluna) => linhas.reduce((soma, x) => soma + x[coluna], 0) / linhas.length);
  const escalas = Array.from({ length: colunas }, (_, coluna) => coluna === 0 ? 1 : Math.sqrt(linhas.reduce((soma, x) => soma + (x[coluna] - mediasX[coluna]) ** 2, 0) / linhas.length) || 1);
  const matriz = Array.from({ length: colunas }, () => Array(colunas + 1).fill(0));
  for (let i = 0; i < linhas.length; i++) {
    const x = linhas[i].map((value, coluna) => coluna === 0 ? 1 : (value - mediasX[coluna]) / escalas[coluna]);
    for (let a = 0; a < colunas; a++) {
      for (let b = 0; b < colunas; b++) matriz[a][b] += x[a] * x[b];
      matriz[a][colunas] += x[a] * alvos[i];
    }
  }
  for (let diagonal = 1; diagonal < colunas; diagonal++) matriz[diagonal][diagonal] += 1;
  for (let pivo = 0; pivo < colunas; pivo++) {
    const divisor = matriz[pivo][pivo];
    if (Math.abs(divisor) < 1e-10) return null;
    for (let coluna = pivo; coluna <= colunas; coluna++) matriz[pivo][coluna] /= divisor;
    for (let linhaIdx = 0; linhaIdx < colunas; linhaIdx++) {
      if (linhaIdx === pivo) continue;
      const fator = matriz[linhaIdx][pivo];
      for (let coluna = pivo; coluna <= colunas; coluna++) matriz[linhaIdx][coluna] -= fator * matriz[pivo][coluna];
    }
  }
  const coeficientes = matriz.map((row) => row[colunas]);
  const xFuturo = [1, ...linhaFutura.map((value, coluna) => (value - mediasX[coluna + 1]) / escalas[coluna + 1])];
  return Math.max(0, xFuturo.reduce((soma, value, i) => soma + value * coeficientes[i], 0));
}

function preverComFatoresExternos(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number, fatores: Map<string, FatorExternoPrevisao>): number | null {
  const variaveis: VariavelExternaPrevisao[] = ["selic_media_pct", "chuva_mm", "credito_rural_brl", "anfavea_atacado", "anfavea_varejo", "anfavea_exportacao"];
  const treino = valores.slice(0, tamanhoTreino);
  const variaveisUsaveis = variaveis.filter((campo) => {
    let disponiveis = 0;
    for (let i = 1; i < tamanhoTreino; i++) {
      const value = fatores.get(chaves[i - 1])?.[campo];
      if (value != null && Number.isFinite(Number(value))) disponiveis++;
    }
    return disponiveis >= Math.max(8, Math.ceil((tamanhoTreino - 1) * 0.55));
  });
  if (!variaveisUsaveis.length) return null;
  const x: number[][] = [];
  const y: number[] = [];
  for (let i = 1; i < tamanhoTreino; i++) {
    const externo = fatores.get(chaves[i - 1]);
    const valoresX = variaveisUsaveis.map((campo) => externo?.[campo]);
    if (valoresX.every((value) => value != null && Number.isFinite(Number(value)))) {
      x.push(valoresX.map(Number));
      y.push(treino[i]);
    }
  }
  if (x.length < Math.max(8, variaveisUsaveis.length * 3)) return null;
  let fatorAnterior: FatorExternoPrevisao | undefined;
  for (let i = tamanhoTreino - 1; i >= 0 && !fatorAnterior; i--) {
    const candidato = fatores.get(chaves[i]);
    if (candidato && variaveisUsaveis.every((campo) => candidato[campo] != null && Number.isFinite(Number(candidato[campo])))) fatorAnterior = candidato;
  }
  const linhaFutura = variaveisUsaveis.map((campo) => fatorAnterior?.[campo]);
  if (linhaFutura.some((value) => value == null || !Number.isFinite(Number(value)))) return null;
  // O ajuste em si e seus preditores vêm do passado disponível; não há realização externa futura.
  return regressaoRidge(x, y, linhaFutura.map(Number));
}

function preverHibridoTcc(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number, fatores: Map<string, FatorExternoPrevisao>) {
  const inicio = Math.max(8, tamanhoTreino - 12);
  let erroBase = 0; let erroExterno = 0; let realizadoComparavel = 0;
  for (let i = inicio; i < tamanhoTreino; i++) {
    if (!Number.isFinite(valores[i])) continue;
    const mes = Number(chaves[i].split("-")[1]);
    const base = preverComModelo(chaves, valores, i, mes, "tendencia_sazonal");
    const externo = preverComFatoresExternos(chaves, valores, i, mes, fatores);
    if (externo != null) {
      erroBase += Math.abs(valores[i] - base);
      erroExterno += Math.abs(valores[i] - externo);
      realizadoComparavel += Math.abs(valores[i]);
    }
  }
  const wapeBase = realizadoComparavel ? erroBase / realizadoComparavel : 1;
  const wapeExterno = realizadoComparavel ? erroExterno / realizadoComparavel : null;
  const previsaoBase = preverComModelo(chaves, valores, tamanhoTreino, mesAlvo, "tendencia_sazonal");
  const previsaoExterna = preverComFatoresExternos(chaves, valores, tamanhoTreino, mesAlvo, fatores);
  if (previsaoExterna == null || wapeExterno == null || wapeExterno > wapeBase) return { valor: previsaoBase, pesoHistorico: 0, usouFatores: false };
  // Pesos inversos ao WAPE, limitados para não deixar poucos meses dominarem o modelo.
  const precisaoBase = 1 / Math.max(0.05, wapeBase);
  const precisaoExterna = 1 / Math.max(0.05, wapeExterno);
  const pesoHistorico = Math.max(0.15, Math.min(0.75, precisaoExterna / (precisaoBase + precisaoExterna)));
  return { valor: Math.max(0, previsaoBase * (1 - pesoHistorico) + previsaoExterna * pesoHistorico), pesoHistorico, usouFatores: true };
}

function preverComModelo(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number, modelo: ModeloPrevisao): number {
  if (modelo === "tendencia_sazonal") return previsaoTendenciaSazonal(chaves, valores, tamanhoTreino, mesAlvo);
  if (modelo === "sazonal_ingenua") return previsaoSazonalIngenua(chaves, valores, tamanhoTreino, mesAlvo) ?? previsaoTendenciaSazonal(chaves, valores, tamanhoTreino, mesAlvo);
  const janela = valores.slice(Math.max(0, tamanhoTreino - (modelo === "media_recente" ? 3 : 6)), tamanhoTreino);
  if (!janela.length) return 0;
  if (modelo === "media_recente") return janela.reduce((sum, value) => sum + value, 0) / janela.length;
  const pesoTotal = janela.reduce((sum, _, index) => sum + index + 1, 0);
  return janela.reduce((sum, value, index) => sum + value * (index + 1), 0) / pesoTotal;
}

function selecionarModelo(chaves: string[], valores: number[], tamanhoTreino: number): ModeloPrevisao {
  const modelos: ModeloPrevisao[] = ["tendencia_sazonal", "sazonal_ingenua", "media_recente", "media_ponderada"];
  const inicio = Math.max(6, tamanhoTreino - 12);
  let melhor: ModeloPrevisao = "tendencia_sazonal";
  let melhorWape = Number.POSITIVE_INFINITY;
  for (const modelo of modelos) {
    let erro = 0;
    let realizado = 0;
    for (let i = inicio; i < tamanhoTreino; i++) {
      const mesAlvo = Number(chaves[i].split("-")[1]);
      erro += Math.abs(valores[i] - preverComModelo(chaves, valores, i, mesAlvo, modelo));
      realizado += Math.abs(valores[i]);
    }
    const wape = realizado ? erro / realizado : Number.POSITIVE_INFINITY;
    if (wape < melhorWape) {
      melhorWape = wape;
      melhor = modelo;
    }
  }
  return melhor;
}

function preverAutomatico(chaves: string[], valores: number[], tamanhoTreino: number, mesAlvo: number): number {
  const modelo = selecionarModelo(chaves, valores, tamanhoTreino);
  const inicio = Math.max(6, tamanhoTreino - 12);
  let erroCemag = 0; let realizadoCemag = 0; let erroBase = 0; let realizadoBase = 0;
  for (let alvo = inicio; alvo < tamanhoTreino; alvo++) {
    const mes = Number(chaves[alvo].split("-")[1]);
    erroCemag += Math.abs(valores[alvo] - preverCemagAdaptativo(chaves, valores, alvo, mes));
    realizadoCemag += Math.abs(valores[alvo]);
    erroBase += Math.abs(valores[alvo] - preverComModelo(chaves, valores, alvo, mes, selecionarModelo(chaves, valores, alvo)));
    realizadoBase += Math.abs(valores[alvo]);
  }
  const cemagWape = realizadoCemag ? erroCemag / realizadoCemag : Number.POSITIVE_INFINITY;
  const baseWape = realizadoBase ? erroBase / realizadoBase : Number.POSITIVE_INFINITY;
  return cemagWape < baseWape ? preverCemagAdaptativo(chaves, valores, tamanhoTreino, mesAlvo) : preverComModelo(chaves, valores, tamanhoTreino, mesAlvo, modelo);
}

export function gerarPrevisaoMensal(dados: TransacaoTratada[], horizonte = 6, metrica = "Faturamento", opcoes?: { incluirMesVigente?: boolean; modelo?: ModeloPrevisaoSelecionado; fatoresExternos?: FatorExternoPrevisao[]; calendario?: CompanyCalendarSettings }): { serie: PrevisaoMensal[]; mape: number | null; metodo: string; historicoMeses: number; metrica: string } {
  const mensal = new Map<string, number>();
  const porMes = new Map<string, TransacaoTratada[]>();
  for (const d of dados) {
    if (!porMes.has(d.ano_mes)) porMes.set(d.ano_mes, []);
    porMes.get(d.ano_mes)!.push(d);
  }
  for (const [mes, rows] of porMes) mensal.set(mes, valorMensalPrevisao(rows, metrica));
  const totaisMensais = new Map(mensal);
  const calendario = opcoes?.calendario ?? DEFAULT_COMPANY_SETTINGS.calendar;
  const agora = new Date();
  const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
  if (calendario) {
    for (const [mes, total] of mensal) {
      const [ano, numeroMes] = mes.split("-").map(Number);
      const diasUteis = mes === mesAtual
        ? countElapsedWorkingDaysInMonth(ano, numeroMes, agora, calendario)
        : countWorkingDaysInMonth(ano, numeroMes, calendario);
      mensal.set(mes, total / Math.max(1, diasUteis));
    }
  }
  const observadas = Array.from(mensal.keys()).sort();
  const chaves: string[] = [];
  if (observadas.length) {
    const [anoInicio, mesInicio] = observadas[0].split("-").map(Number);
    const [anoFim, mesFim] = observadas.at(-1)!.split("-").map(Number);
    const cursor = new Date(anoInicio, mesInicio - 1, 1);
    const fim = new Date(anoFim, mesFim - 1, 1);
    while (cursor <= fim) {
      const chave = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      chaves.push(chave);
      if (!mensal.has(chave)) mensal.set(chave, 0);
      cursor.setMonth(cursor.getMonth() + 1);
    }
  }
  if (chaves.length < 6) return { serie: [], mape: null, metodo: "Histórico insuficiente", historicoMeses: chaves.length, metrica };
  const incluirMesVigente = opcoes?.incluirMesVigente ?? true;
  if (incluirMesVigente && chaves[chaves.length - 1] < mesAtual) {
    chaves.push(mesAtual);
    mensal.set(mesAtual, 0);
  }
  const valores = chaves.map((k) => mensal.get(k) || 0);
  const fatoresExternos = resolverFatoresExternos(opcoes?.fatoresExternos);
  const modeloTcc = opcoes?.modelo === "tcc_hibrido";
  const modeloCemag = opcoes?.modelo === "cemag_adaptativo";
  const mesVigente = incluirMesVigente && chaves[chaves.length - 1] === mesAtual;
  const valoresTreino = mesVigente ? valores.slice(0, -1) : valores;
  const ultimos = Math.min(24, valoresTreino.length);
  const inicio = valoresTreino.length - ultimos;
  const janela = valoresTreino.slice(inicio);
  const media = janela.reduce((a, b) => a + b, 0) / Math.max(1, janela.length);
  const fatores: Record<number, number[]> = {};
  chaves.slice(0, Math.max(0, chaves.length - (mesVigente ? 7 : 6))).forEach((k) => {
    const mes = Number(k.split("-")[1]);
    (fatores[mes] ||= []).push(mensal.get(k) || 0);
  });
  const mediasSazonais: Record<number, number> = {};
  for (let mes = 1; mes <= 12; mes++) {
    const arr = fatores[mes] || [];
    mediasSazonais[mes] = arr.length && media > 0 ? (arr.reduce((a, b) => a + b, 0) / arr.length) / media : 1;
  }
  const xs = janela.map((_, i) => i + 1);
  const xbar = xs.reduce((a, b) => a + b, 0) / xs.length;
  const ybar = janela.reduce((a, b) => a + b, 0) / janela.length;
  const den = xs.reduce((a, x) => a + (x - xbar) ** 2, 0) || 1;
  const slope = xs.reduce((a, x, i) => a + (x - xbar) * (janela[i] - ybar), 0) / den;
  const intercept = ybar - slope * xbar;
  const modeloSelecionado = selecionarModelo(chaves, valoresTreino, valoresTreino.length);
  const diasPeriodoMes = (ano: number, mes: number) => calendario ? countWorkingDaysInMonth(ano, mes, calendario) : new Date(ano, mes, 0).getDate();
  const previsoes: PrevisaoMensal[] = chaves.map((k, i) => ({ ano_mes: k, mes_num: Number(k.split("-")[1]), realizado: totaisMensais.get(k) ?? valores[i], previsao: null, previsao_retroativa: null, erro_retroativo: null, tipo: "Histórico" }));
  // Backtest visual: estima cada mês usando somente os meses anteriores.
  for (let i = 6; i < chaves.length; i++) {
    if (mesVigente && i === chaves.length - 1) continue;
    const treino = valores.slice(0, i);
    const janelaRetro = treino.slice(-Math.min(24, treino.length));
    const mediaRetro = janelaRetro.reduce((sum, value) => sum + value, 0) / Math.max(1, janelaRetro.length);
    const xsRetro = janelaRetro.map((_, index) => index + 1);
    const xbarRetro = xsRetro.reduce((sum, value) => sum + value, 0) / xsRetro.length;
    const ybarRetro = janelaRetro.reduce((sum, value) => sum + value, 0) / janelaRetro.length;
    const denRetro = xsRetro.reduce((sum, value) => sum + (value - xbarRetro) ** 2, 0) || 1;
    const slopeRetro = xsRetro.reduce((sum, value, index) => sum + (value - xbarRetro) * (janelaRetro[index] - ybarRetro), 0) / denRetro;
    const interceptRetro = ybarRetro - slopeRetro * xbarRetro;
    const fatoresRetro: number[] = treino.filter((_, index) => Number(chaves[index].split("-")[1]) === Number(chaves[i].split("-")[1]));
    const sazonalRetro = fatoresRetro.length && mediaRetro > 0 ? (fatoresRetro.reduce((sum, value) => sum + value, 0) / fatoresRetro.length) / mediaRetro : 1;
    const previstoRetro = modeloTcc
      ? preverHibridoTcc(chaves, valores, i, Number(chaves[i].split("-")[1]), fatoresExternos).valor
      : modeloCemag
        ? preverCemagAdaptativo(chaves, valores, i, Number(chaves[i].split("-")[1]))
        : opcoes?.modelo === "automatico"
          ? preverAutomatico(chaves, valores, i, Number(chaves[i].split("-")[1]))
          : preverComModelo(chaves, valores, i, Number(chaves[i].split("-")[1]), modeloSelecionado);
    const [anoRetro, mesRetro] = chaves[i].split("-").map(Number);
    previsoes[i].previsao_retroativa = previstoRetro * diasPeriodoMes(anoRetro, mesRetro);
    const realizadoRetro = totaisMensais.get(chaves[i]) ?? valores[i];
    previsoes[i].erro_retroativo = realizadoRetro ? ((previsoes[i].previsao_retroativa! - realizadoRetro) / realizadoRetro) * 100 : null;
  }
  if (mesVigente && previsoes.length) {
    const diasNoMes = diasPeriodoMes(agora.getFullYear(), agora.getMonth() + 1);
    const diasDecorridos = Math.max(1, calendario ? countElapsedWorkingDaysInMonth(agora.getFullYear(), agora.getMonth() + 1, agora, calendario) : Math.min(diasNoMes, agora.getDate()));
    const mesNumero = agora.getMonth() + 1;
    const parcialAtual = totaisMensais.get(mesAtual) || 0;
    const tendenciaMesAtual = modeloTcc
      ? preverHibridoTcc(chaves, valoresTreino, valoresTreino.length, mesNumero, fatoresExternos).valor
      : modeloCemag
        ? preverCemagAdaptativo(chaves, valoresTreino, valoresTreino.length, mesNumero)
        : opcoes?.modelo === "automatico"
          ? preverAutomatico(chaves, valoresTreino, valoresTreino.length, mesNumero)
          : Math.max(0, (intercept + slope * (ultimos + 1)) * (mediasSazonais[mesNumero] || 1));
    const estimativaFechamento = parcialAtual > 0 ? Math.max(0, parcialAtual * diasNoMes / diasDecorridos) : tendenciaMesAtual * diasNoMes;
    const referencias = dados.filter((item) => item.mes_num === mesNumero && item.ano !== agora.getFullYear());
    const totaisHistoricosPorDiaUtil = Array.from(new Set(referencias.map((item) => item.ano))).map((ano) => valorMensalPrevisao(referencias.filter((item) => item.ano === ano), metrica) / Math.max(1, diasPeriodoMes(ano, mesNumero))).filter((value) => Number.isFinite(value));
    const referenciaHistoricaMes = totaisHistoricosPorDiaUtil.length ? (totaisHistoricosPorDiaUtil.reduce((sum, value) => sum + value, 0) / totaisHistoricosPorDiaUtil.length) * diasNoMes : null;
    const atual = previsoes[previsoes.length - 1];
    previsoes[previsoes.length - 1] = { ...atual, realizado: null, realizado_parcial: parcialAtual > 0 ? atual.realizado : null, estimativa_fechamento: estimativaFechamento, referencia_historica_mes: referenciaHistoricaMes, dias_decorridos: parcialAtual > 0 ? diasDecorridos : 0, dias_periodo: diasNoMes, previsao: estimativaFechamento, mes_vigente: true, tipo: "Previsão" };
  }
  const ultimo = new Date(Number(chaves[chaves.length - 1].split("-")[0]), Number(chaves[chaves.length - 1].split("-")[1]) - 1, 1);
  for (let i = 1; i <= horizonte; i++) {
    const dt = new Date(ultimo.getFullYear(), ultimo.getMonth() + i, 1);
    const mes = dt.getMonth() + 1;
    const base = Math.max(0, intercept + slope * (ultimos + i));
    const taxaDiaUtil = modeloTcc
      ? preverHibridoTcc(chaves, valoresTreino, valoresTreino.length, mes, fatoresExternos).valor
      : modeloCemag
        ? preverCemagAdaptativo(chaves, valoresTreino, valoresTreino.length, mes, undefined, i)
        : opcoes?.modelo === "automatico"
          ? preverAutomatico(chaves, valoresTreino, valoresTreino.length, mes)
          : preverComModelo(chaves, valores, valoresTreino.length, mes, modeloSelecionado);
    previsoes.push({ ano_mes: `${dt.getFullYear()}-${String(mes).padStart(2, "0")}`, mes_num: mes, realizado: null, previsao: taxaDiaUtil * diasPeriodoMes(dt.getFullYear(), mes), tipo: "Previsão" });
  }
  const hibridoComFatores = modeloTcc && horizonte > 0
    ? preverHibridoTcc(chaves, valoresTreino, valoresTreino.length, Number(previsoes.at(-horizonte)!.ano_mes.split("-")[1]), fatoresExternos).usouFatores
    : false;
  const holdout = Math.min(12, Math.floor(valoresTreino.length / 4));
  let erro = 0; let n = 0;
  if (holdout >= 1) {
    for (let i = valoresTreino.length - holdout; i < valoresTreino.length; i++) {
      if (valoresTreino[i] === 0) continue;
      const previsto = modeloTcc
        ? preverHibridoTcc(chaves, valores, i, Number(chaves[i].split("-")[1]), fatoresExternos).valor
        : modeloCemag
          ? preverCemagAdaptativo(chaves, valores, i, Number(chaves[i].split("-")[1]))
          : opcoes?.modelo === "automatico"
            ? preverAutomatico(chaves, valores, i, Number(chaves[i].split("-")[1]))
            : preverComModelo(chaves, valores, i, Number(chaves[i].split("-")[1]), modeloSelecionado);
      erro += Math.abs((valoresTreino[i] - previsto) / valoresTreino[i]); n++;
    }
  }
  const mape = n ? (erro / n) * 100 : null;
  const margem = Math.min(0.35, Math.max(0.08, ((mape ?? 15) / 100) * 1.5));
  const serieComCenarios = previsoes.map((item) => {
    if (item.previsao != null) return { ...item, conservador: Math.max(0, item.previsao * (1 - margem)), otimista: item.previsao * (1 + margem) };
    if (item.previsao_retroativa != null) return { ...item, conservador_retroativo: Math.max(0, item.previsao_retroativa * (1 - margem)), otimista_retroativo: item.previsao_retroativa * (1 + margem) };
    return item;
  });
  const metodoBase: Record<ModeloPrevisao, string> = { tendencia_sazonal: "tendência linear + sazonalidade mensal", sazonal_ingenua: "sazonal ingênua do mesmo mês", media_recente: "média dos 3 meses mais recentes", media_ponderada: "média ponderada dos 6 meses mais recentes" };
  const metodo = modeloTcc
    ? hibridoComFatores ? "Híbrido inspirado no TCC: tendência/sazonalidade + fatores externos, ponderados por validação" : "Híbrido inspirado no TCC: tendência/sazonalidade (fatores externos sem cobertura suficiente)"
    : modeloCemag
      ? estimarParametrosCemag(chaves, valoresTreino, valoresTreino.length).modo === "intermitente"
        ? "CEMAG adaptativo: Croston SBA para demanda intermitente"
        : "CEMAG adaptativo: tendência robusta amortecida + sazonalidade mediana"
      : metodoBase[modeloSelecionado];
  return { serie: serieComCenarios, mape, metodo: mesVigente ? `Run-rate do mês vigente + ${metodo}` : metodo, historicoMeses: chaves.length, metrica };
}

export function validarPrevisaoMensal(dados: TransacaoTratada[], metrica = "Faturamento", opcoes?: { modelo?: ModeloPrevisaoSelecionado; fatoresExternos?: FatorExternoPrevisao[] }): { mape: number | null; mae: number | null; wape: number | null; pontos: number } {
  const porMes = new Map<string, TransacaoTratada[]>();
  for (const d of dados) {
    if (!porMes.has(d.ano_mes)) porMes.set(d.ano_mes, []);
    porMes.get(d.ano_mes)!.push(d);
  }
  const observadas = Array.from(porMes.keys()).sort();
  const chaves: string[] = [];
  if (observadas.length) {
    const [anoInicio, mesInicio] = observadas[0].split("-").map(Number);
    const [anoFim, mesFim] = observadas.at(-1)!.split("-").map(Number);
    const cursor = new Date(anoInicio, mesInicio - 1, 1);
    const fim = new Date(anoFim, mesFim - 1, 1);
    while (cursor <= fim) {
      chaves.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`);
      cursor.setMonth(cursor.getMonth() + 1);
    }
  }
  const valores = chaves.map((k) => porMes.has(k) ? valorMensalPrevisao(porMes.get(k)!, metrica) : 0);
  const fatoresExternos = resolverFatoresExternos(opcoes?.fatoresExternos);
  const inicioTeste = Math.max(6, valores.length - 12);
  const errosPct: number[] = [];
  const errosAbs: number[] = [];
  let somaErroAbs = 0;
  let somaRealizadoAbs = 0;
  for (let i = inicioTeste; i < valores.length; i++) {
    const treino = valores.slice(0, i);
    if (treino.length < 6) continue;
    const mesAlvo = Number(chaves[i].split("-")[1]);
    const previsao = opcoes?.modelo === "tcc_hibrido"
      ? preverHibridoTcc(chaves, valores, i, mesAlvo, fatoresExternos).valor
      : opcoes?.modelo === "cemag_adaptativo"
        ? preverCemagAdaptativo(chaves, valores, i, mesAlvo)
        : opcoes?.modelo === "automatico"
          ? preverAutomatico(chaves, valores, i, mesAlvo)
          : preverComModelo(chaves, valores, i, mesAlvo, selecionarModelo(chaves, valores, i));
    const erroAbs = Math.abs(valores[i] - previsao);
    errosAbs.push(erroAbs);
    if (valores[i] !== 0) errosPct.push(erroAbs / Math.abs(valores[i]) * 100);
    somaErroAbs += erroAbs;
    somaRealizadoAbs += Math.abs(valores[i]);
  }
  return { mape: errosPct.length ? errosPct.reduce((a, b) => a + b, 0) / errosPct.length : null, mae: errosAbs.length ? errosAbs.reduce((a, b) => a + b, 0) / errosAbs.length : null, wape: somaRealizadoAbs ? (somaErroAbs / somaRealizadoAbs) * 100 : null, pontos: errosAbs.length };
}
