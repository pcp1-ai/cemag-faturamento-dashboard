import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Filter, RotateCcw, Search } from "lucide-react";

export interface FiltrosState {
  dataInicio: string;
  dataFim: string;
  considerarTodasFormas: boolean;
  tiposVendaSelecionados: string[];
  familiasExcluidas: string[];
  anos: number[];
  regioes: string[];
  ufs: string[];
  cidades: string[];
  representantes: string[];
  listasPreco: string[];
  clientes: string[];
  clientesBase: string[];
  categorias: string[];
  descricoesGenericas: string[];
  gruposModelo: string[];
  familias: string[];
  tiposProduto: string[];
  cores: string[];
  buscaProduto: string;
  buscaGeral: string;
}

interface SidebarFiltersProps {
  filtros: FiltrosState;
  setFiltros: React.Dispatch<React.SetStateAction<FiltrosState>>;
  opcoesFiltros: {
    tiposVenda: string[];
    familias: string[];
    anos: number[];
    regioes: string[];
    ufs: string[];
    cidades: string[];
    representantes: string[];
    listasPreco: string[];
    clientes: string[];
    clientesBase: string[];
    categorias: string[];
    descricoes: string[];
    gruposModelo: string[];
    tiposProduto: string[];
    cores: string[];
  };
  onResetFiltros: () => void;
  linhasFiltradas: number;
  totalLinhasValidas: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

type Categoria = "Período" | "Produtos" | "Clientes e vendas" | "Localização" | "Outros";
type PresetData = "Mês atual" | "Mês anterior" | "Últimos 30 dias" | "Ano atual" | "Todo o período" | "Personalizado";

const paraISO = (data: Date) => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
};

const intervaloPreset = (preset: Exclude<PresetData, "Personalizado">, hoje = new Date()) => {
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  const fim = new Date(ano, mes, hoje.getDate());
  if (preset === "Todo o período") return { dataInicio: "", dataFim: "" };
  if (preset === "Mês atual") return { dataInicio: paraISO(new Date(ano, mes, 1)), dataFim: paraISO(fim) };
  if (preset === "Mês anterior") return { dataInicio: paraISO(new Date(ano, mes - 1, 1)), dataFim: paraISO(new Date(ano, mes, 0)) };
  if (preset === "Últimos 30 dias") {
    const inicio = new Date(ano, mes, hoje.getDate());
    inicio.setDate(inicio.getDate() - 29);
    return { dataInicio: paraISO(inicio), dataFim: paraISO(fim) };
  }
  return { dataInicio: paraISO(new Date(ano, 0, 1)), dataFim: paraISO(fim) };
};

const categorias: Categoria[] = ["Período", "Produtos", "Clientes e vendas", "Localização", "Outros"];
const camposPorCategoria: Record<Categoria, (keyof FiltrosState)[]> = {
  Período: ["dataInicio", "dataFim", "anos"],
  Produtos: ["tiposProduto", "cores", "buscaProduto", "categorias", "descricoesGenericas", "gruposModelo", "familias"],
  "Clientes e vendas": ["tiposVendaSelecionados", "representantes", "listasPreco", "clientes", "clientesBase"],
  Localização: ["regioes", "ufs", "cidades"],
  Outros: ["familiasExcluidas", "buscaGeral"],
};

export const SidebarFilters: React.FC<SidebarFiltersProps> = ({
  filtros, setFiltros, opcoesFiltros, onResetFiltros, linhasFiltradas,
  totalLinhasValidas, isOpenMobile, onCloseMobile,
}) => {
  const drawerRef = useRef<HTMLElement>(null);
  const [buscasFiltros, setBuscasFiltros] = useState<Record<string, string>>({});
  const [categoria, setCategoria] = useState<Categoria>("Período");

  useEffect(() => {
    if (!isOpenMobile || !window.matchMedia("(max-width: 1023px)").matches) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = drawerRef.current;
    const focusable = () => drawer?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    focusable()?.[0]?.focus();
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawer) return;
      const items = Array.from(focusable() ?? []);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", keepFocusInside);
    return () => { document.removeEventListener("keydown", keepFocusInside); previouslyFocused?.focus(); };
  }, [isOpenMobile]);

  const buscaDoFiltro = (key: string) => buscasFiltros[key] || "";
  const atualizarBuscaFiltro = (key: string, value: string) => setBuscasFiltros((prev) => ({ ...prev, [key]: value }));
  const alternarItem = (key: keyof FiltrosState, item: string | number) => {
    setFiltros((prev) => {
      const atual = (prev[key] as (string | number)[]) || [];
      return { ...prev, [key]: atual.includes(item) ? atual.filter((value) => value !== item) : [...atual, item] };
    });
  };
  const limparArray = (key: keyof FiltrosState) => setFiltros((prev) => ({ ...prev, [key]: [] }));
  const selecionarTudo = (key: keyof FiltrosState, opcoes: (string | number)[]) => setFiltros((prev) => ({ ...prev, [key]: [...opcoes] }));

  const aplicarPreset = (preset: Exclude<PresetData, "Personalizado">) => {
    setFiltros((prev) => ({ ...prev, ...intervaloPreset(preset) }));
  };

  const presetAtivo = useMemo<PresetData>(() => {
    const presets: Exclude<PresetData, "Personalizado">[] = ["Mês atual", "Mês anterior", "Últimos 30 dias", "Ano atual", "Todo o período"];
    return presets.find((preset) => {
      const intervalo = intervaloPreset(preset);
      return intervalo.dataInicio === filtros.dataInicio && intervalo.dataFim === filtros.dataFim;
    }) ?? "Personalizado";
  }, [filtros.dataInicio, filtros.dataFim]);

  const contarCategoria = (nome: Categoria) => {
    const campos = camposPorCategoria[nome];
    return campos.reduce((total, campo) => {
      const valor = filtros[campo];
      if (Array.isArray(valor)) return total + valor.length;
      if (campo === "dataInicio" || campo === "dataFim") return total;
      return total + (typeof valor === "string" && valor.trim() ? 1 : 0);
    }, 0) + (nome === "Período" && (filtros.dataInicio || filtros.dataFim) ? 1 : 0);
  };
  const totalFiltrosAtivos = categorias.reduce((total, nome) => total + contarCategoria(nome), 0);

  const etiquetasAtivas = useMemo(() => {
    const etiquetas: { id: string; label: string; limpar: () => void }[] = [];
    const addArray = (key: keyof FiltrosState, label: string, valores: (string | number)[]) => valores.forEach((valor) => {
      etiquetas.push({ id: `${String(key)}:${String(valor)}`, label: `${label}: ${valor}`, limpar: () => alternarItem(key, valor) });
    });
    if (filtros.dataInicio || filtros.dataFim) etiquetas.push({ id: "periodo", label: `Período: ${filtros.dataInicio || "início"} a ${filtros.dataFim || "hoje"}`, limpar: () => setFiltros((prev) => ({ ...prev, dataInicio: "", dataFim: "" })) });
    addArray("anos", "Ano", filtros.anos);
    addArray("tiposProduto", "Tipo", filtros.tiposProduto);
    addArray("cores", "Cor", filtros.cores);
    addArray("categorias", "Categoria", filtros.categorias);
    addArray("descricoesGenericas", "Descrição", filtros.descricoesGenericas);
    addArray("gruposModelo", "Grupo/modelo", filtros.gruposModelo);
    addArray("familias", "Família", filtros.familias);
    addArray("familiasExcluidas", "Família excluída", filtros.familiasExcluidas);
    if (!filtros.considerarTodasFormas) addArray("tiposVendaSelecionados", "Venda", filtros.tiposVendaSelecionados);
    addArray("representantes", "Representante", filtros.representantes);
    addArray("listasPreco", "Lista de preço", filtros.listasPreco);
    addArray("clientes", "Cliente", filtros.clientes);
    addArray("clientesBase", "Cliente base", filtros.clientesBase);
    addArray("regioes", "Região", filtros.regioes);
    addArray("ufs", "UF", filtros.ufs);
    addArray("cidades", "Cidade", filtros.cidades);
    const buscaProduto = filtros.buscaProduto || "";
    const buscaGeral = filtros.buscaGeral || "";
    if (buscaProduto.trim()) etiquetas.push({ id: "busca-produto", label: `Produto: ${buscaProduto}`, limpar: () => setFiltros((prev) => ({ ...prev, buscaProduto: "" })) });
    if (buscaGeral.trim()) etiquetas.push({ id: "busca-geral", label: `Busca: ${buscaGeral}`, limpar: () => setFiltros((prev) => ({ ...prev, buscaGeral: "" })) });
    return etiquetas;
  }, [filtros, setFiltros]);

  const renderMultiSelect = (label: string, key: keyof FiltrosState, opcoes: (string | number)[], limiteExibicao = 80) => {
    const selecionados = (filtros[key] as (string | number)[]) || [];
    const busca = buscaDoFiltro(String(key));
    const opcoesFiltradas = busca.trim() ? opcoes.filter((op) => String(op).toLocaleLowerCase().includes(busca.trim().toLocaleLowerCase())) : opcoes;
    return (
      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2 text-slate-300 font-medium">
          <span>{label}</span>
          <div className="flex items-center gap-2">
            {opcoes.length > 0 && <button type="button" onClick={() => selecionarTudo(key, opcoes)} className="text-[10px] text-sky-400 hover:text-sky-300">Selecionar tudo</button>}
            {selecionados.length > 0 && <button type="button" onClick={() => limparArray(key)} className="text-[10px] text-orange-400 hover:text-orange-300">Limpar seleção</button>}
          </div>
        </div>
        {opcoes.length > 5 && <div className="relative">
          <input type="search" value={busca} onChange={(e) => atualizarBuscaFiltro(String(key), e.target.value)} placeholder={`Buscar ${label.toLowerCase()}...`} className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded pl-7 pr-2 py-1.5 text-[11px] focus:ring-1 focus:ring-orange-500" />
          <Search className="w-3 h-3 text-slate-500 absolute left-2 top-2" />
        </div>}
        <div className="max-h-36 overflow-y-auto bg-slate-900/90 border border-slate-800 rounded-lg p-1.5 space-y-1 text-slate-200">
          {opcoesFiltradas.slice(0, limiteExibicao).map((op) => <label key={String(op)} className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800/80 cursor-pointer select-none text-[11px] sm:min-h-0 sm:p-1">
            <input type="checkbox" checked={selecionados.includes(op)} onChange={() => alternarItem(key, op)} className="rounded border-slate-700 text-orange-500 focus:ring-orange-500 bg-slate-800" />
            <span className="truncate">{String(op)}</span>
          </label>)}
          {opcoesFiltradas.length === 0 && <div className="text-[10px] text-slate-500 p-1">Nenhuma opção encontrada</div>}
        </div>
      </div>
    );
  };

  const renderPeriodo = () => {
    const presets: Exclude<PresetData, "Personalizado">[] = ["Mês atual", "Mês anterior", "Últimos 30 dias", "Ano atual", "Todo o período"];
    return <div className="space-y-4">
      <section className="space-y-2">
        <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Escolha um período</h3>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((preset) => <button key={preset} type="button" onClick={() => aplicarPreset(preset)} aria-pressed={presetAtivo === preset} className={`min-h-10 rounded-lg border px-2 text-[11px] font-medium transition-colors ${presetAtivo === preset ? "border-orange-500 bg-orange-500/15 text-orange-200" : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"}`}>{preset}</button>)}
          <span aria-current={presetAtivo === "Personalizado" ? "date" : undefined} className={`flex min-h-10 items-center justify-center rounded-lg border px-2 text-[11px] font-medium ${presetAtivo === "Personalizado" ? "border-orange-500 bg-orange-500/15 text-orange-200" : "border-slate-700 bg-slate-900 text-slate-300"}`}>Personalizado</span>
        </div>
      </section>
      <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
        <div><h3 className="text-[11px] font-bold text-slate-200">Datas personalizadas</h3><p className="mt-1 text-[10px] text-slate-400">O intervalo é aplicado automaticamente.</p></div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] text-slate-400">Início<input aria-label="Data inicial" type="date" value={filtros.dataInicio} onChange={(e) => setFiltros((prev) => ({ ...prev, dataInicio: e.target.value }))} className="mt-1 w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2 py-2 text-xs focus:ring-1 focus:ring-orange-500" /></label>
          <label className="text-[10px] text-slate-400">Fim<input aria-label="Data final" type="date" value={filtros.dataFim} onChange={(e) => setFiltros((prev) => ({ ...prev, dataFim: e.target.value }))} className="mt-1 w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2 py-2 text-xs focus:ring-1 focus:ring-orange-500" /></label>
        </div>
      </section>
      {renderMultiSelect("Ano", "anos", opcoesFiltros.anos)}
    </div>;
  };

  const renderProdutos = () => <div className="space-y-4">
    <div className="space-y-2"><h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Buscar por produto</h3><p className="text-[10px] text-slate-500">Código, descrição ou modelo.</p><div className="relative"><input type="text" placeholder="Ex.: código da carreta, CBHM, tanque..." value={filtros.buscaProduto} onChange={(e) => setFiltros((prev) => ({ ...prev, buscaProduto: e.target.value }))} className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-xs focus:ring-1 focus:ring-orange-500" /><Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" /></div></div>
    {renderMultiSelect("Tipo de produto", "tiposProduto", opcoesFiltros.tiposProduto)}
    {renderMultiSelect("Cor (carretas/conjuntos)", "cores", opcoesFiltros.cores)}
    {renderMultiSelect("Categoria", "categorias", opcoesFiltros.categorias)}
    {renderMultiSelect("Descrição genérica", "descricoesGenericas", opcoesFiltros.descricoes)}
    {renderMultiSelect("Grupo / modelo", "gruposModelo", opcoesFiltros.gruposModelo)}
    {renderMultiSelect("Família", "familias", opcoesFiltros.familias)}
  </div>;

  const renderClientesVendas = () => <div className="space-y-4">
    <section className="space-y-3"><h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Forma de venda</h3>
      <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900/60 border border-slate-800 cursor-pointer"><input type="checkbox" checked={filtros.considerarTodasFormas} onChange={(e) => setFiltros((prev) => ({ ...prev, considerarTodasFormas: e.target.checked }))} className="rounded text-orange-500 focus:ring-orange-500" /><span className="text-[11px] font-medium text-amber-300">Considerar todas as formas de venda</span></label>
      {!filtros.considerarTodasFormas && <div className="space-y-2"><p className="text-[10px] text-slate-400">Marque uma ou mais formas de venda.</p><div className="relative"><input type="search" value={buscaDoFiltro("tiposVenda")} onChange={(e) => atualizarBuscaFiltro("tiposVenda", e.target.value)} placeholder="Buscar forma de venda..." className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-[11px]" /><Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2.5" /></div><div className="max-h-40 overflow-y-auto bg-slate-900 border border-slate-800 rounded-lg p-1.5 space-y-1">{opcoesFiltros.tiposVenda.filter((tipo) => !buscaDoFiltro("tiposVenda") || tipo.toLocaleLowerCase().includes(buscaDoFiltro("tiposVenda").toLocaleLowerCase())).map((tipo) => <label key={tipo} className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800 cursor-pointer text-[11px]"><input type="checkbox" checked={filtros.tiposVendaSelecionados.includes(tipo)} onChange={() => alternarItem("tiposVendaSelecionados", tipo)} className="rounded text-orange-500 focus:ring-orange-500" /><span className="truncate text-slate-300">{tipo}</span></label>)}</div></div>}
    </section>
    {renderMultiSelect("Cliente", "clientes", opcoesFiltros.clientes)}
    {renderMultiSelect("Cliente base", "clientesBase", opcoesFiltros.clientesBase)}
    {renderMultiSelect("Representante", "representantes", opcoesFiltros.representantes)}
    {renderMultiSelect("Lista de preço por UF", "listasPreco", opcoesFiltros.listasPreco)}
  </div>;

  const renderLocalizacao = () => <div className="space-y-4">
    <p className="text-[10px] text-slate-400">Combine região, estado e cidade para localizar as vendas.</p>
    {renderMultiSelect("Região", "regioes", opcoesFiltros.regioes)}
    {renderMultiSelect("UF (estado)", "ufs", opcoesFiltros.ufs)}
    {renderMultiSelect("Cidade", "cidades", opcoesFiltros.cidades)}
  </div>;

  const renderOutros = () => <div className="space-y-4">
    <section className="space-y-2"><h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Exclusões da análise</h3><p className="text-[10px] text-slate-400">Remova famílias específicas de todas as análises, como acessórios ou códigos avulsos.</p><div className="relative"><input type="search" value={buscaDoFiltro("familiasExcluidas")} onChange={(e) => atualizarBuscaFiltro("familiasExcluidas", e.target.value)} placeholder="Buscar família para excluir..." className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-[11px]" /><Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2.5" /></div><div className="max-h-40 overflow-y-auto bg-slate-900 border border-slate-800 rounded-lg p-1.5 space-y-1">{opcoesFiltros.familias.filter((fam) => !buscaDoFiltro("familiasExcluidas") || fam.toLocaleLowerCase().includes(buscaDoFiltro("familiasExcluidas").toLocaleLowerCase())).map((fam) => <label key={fam} className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800 cursor-pointer text-[11px]"><input type="checkbox" checked={filtros.familiasExcluidas.includes(fam)} onChange={() => alternarItem("familiasExcluidas", fam)} className="rounded text-red-500 focus:ring-red-500" /><span className={filtros.familiasExcluidas.includes(fam) ? "text-red-400 line-through truncate" : "text-slate-300 truncate"}>{fam}</span></label>)}</div></section>
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[10px] text-slate-400">A busca geral do dashboard fica no topo da página e também aparece entre os filtros ativos.</div>
  </div>;

  const conteudoCategoria: Record<Categoria, () => React.ReactNode> = {
    Período: renderPeriodo, Produtos: renderProdutos, "Clientes e vendas": renderClientesVendas,
    Localização: renderLocalizacao, Outros: renderOutros,
  };

  return <>
    <button type="button" aria-label="Fechar painel de filtros" tabIndex={isOpenMobile ? 0 : -1} className={`fixed inset-0 z-40 bg-black/20 transition-opacity duration-200 lg:hidden ${isOpenMobile ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={onCloseMobile} />
    <aside ref={drawerRef} id="cemag-filter-drawer" role="complementary" aria-label="Painel de filtros" aria-hidden={!isOpenMobile} inert={!isOpenMobile} className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(94vw,420px)] flex-col overflow-hidden border-r border-slate-800 bg-[#0E131F] shadow-2xl transition-[transform,width,opacity] duration-200 ease-out lg:sticky lg:top-32 lg:bottom-auto lg:z-20 lg:h-[calc(100dvh-8rem)] lg:w-0 lg:shrink-0 lg:translate-x-0 lg:opacity-0 lg:shadow-none ${isOpenMobile ? "translate-x-0 lg:w-[360px] lg:opacity-100 lg:shadow-2xl" : "-translate-x-full lg:pointer-events-none"}`}>
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
        <div className="flex items-center gap-2"><Filter className="w-4 h-4 text-orange-500" /><div><h2 className="font-bold text-sm text-white tracking-wide uppercase">Painel de filtros</h2><p className="mt-0.5 text-[10px] text-slate-400">Os resultados mudam na hora</p></div></div>
        <div className="flex items-center gap-2"><button type="button" onClick={onResetFiltros} title="Limpar filtros" className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-medium text-slate-300 hover:border-orange-500 hover:text-white">Limpar filtros</button><button type="button" onClick={onCloseMobile} aria-label="Fechar filtros" className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"><X className="w-4 h-4" /></button></div>
      </div>
      <div className="px-4 py-2 bg-slate-900/40 border-b border-slate-800/80 text-[11px] text-slate-400 flex justify-between items-center"><span>Linhas encontradas</span><span className="font-bold text-orange-400">{linhasFiltradas.toLocaleString("pt-BR")} / {totalLinhasValidas.toLocaleString("pt-BR")}</span></div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3"><div className="flex items-center justify-between gap-2"><h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Filtros aplicados</h3><span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-semibold text-orange-300">{totalFiltrosAtivos}</span></div>
          {etiquetasAtivas.length ? <div className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">{etiquetasAtivas.map((tag) => <button key={tag.id} type="button" onClick={tag.limpar} title={`Remover ${tag.label}`} className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-700 bg-slate-950 px-2 py-1 text-left text-[10px] text-slate-200 hover:border-orange-500 hover:text-white"><span className="truncate">{tag.label}</span><X className="h-3 w-3 shrink-0 text-slate-400" /></button>)}</div> : <p className="mt-2 text-[10px] text-slate-500">Nenhum filtro adicional aplicado.</p>}
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-1"><div role="tablist" aria-label="Categorias de filtros" aria-orientation="vertical" className="grid grid-cols-1 gap-1 sm:grid-cols-2">{categorias.map((nome) => { const count = contarCategoria(nome); return <button key={nome} type="button" role="tab" id={`filter-tab-${nome}`} aria-selected={categoria === nome} aria-controls="filter-category-panel" onClick={() => setCategoria(nome)} className={`flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 text-left text-[11px] font-medium transition-colors ${categoria === nome ? "bg-orange-500/15 text-orange-200 ring-1 ring-orange-500/40" : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"}`}><span>{nome}</span>{count > 0 && <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[9px] text-orange-300">{count}</span>}</button>; })}</div></div>
        <section id="filter-category-panel" role="tabpanel" aria-labelledby={`filter-tab-${categoria}`} className="min-h-64 rounded-xl border border-slate-800 bg-slate-900/20 p-3">{conteudoCategoria[categoria]()}</section>
        <p className="pb-4 text-center text-[10px] text-slate-500">Filtros de listas vazias consideram todos os itens.</p>
      </div>
    </aside>
  </>;
};
