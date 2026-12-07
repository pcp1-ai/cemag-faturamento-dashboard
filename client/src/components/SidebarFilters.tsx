import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Filter,
  Search,
  CalendarDays,
  Package,
  Users,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";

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

type Categoria =
  "Período" | "Produtos" | "Clientes e vendas" | "Localização" | "Outros";
type PresetData =
  | "Mês atual"
  | "Mês anterior"
  | "Últimos 30 dias"
  | "Ano atual"
  | "Todo o período"
  | "Personalizado";

const paraISO = (data: Date) => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
};

const intervaloPreset = (
  preset: Exclude<PresetData, "Personalizado">,
  hoje = new Date()
) => {
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  const fim = new Date(ano, mes, hoje.getDate());
  if (preset === "Todo o período") return { dataInicio: "", dataFim: "" };
  if (preset === "Mês atual")
    return {
      dataInicio: paraISO(new Date(ano, mes, 1)),
      dataFim: paraISO(fim),
    };
  if (preset === "Mês anterior")
    return {
      dataInicio: paraISO(new Date(ano, mes - 1, 1)),
      dataFim: paraISO(new Date(ano, mes, 0)),
    };
  if (preset === "Últimos 30 dias") {
    const inicio = new Date(ano, mes, hoje.getDate());
    inicio.setDate(inicio.getDate() - 29);
    return { dataInicio: paraISO(inicio), dataFim: paraISO(fim) };
  }
  return { dataInicio: paraISO(new Date(ano, 0, 1)), dataFim: paraISO(fim) };
};

const categorias: Categoria[] = [
  "Período",
  "Produtos",
  "Clientes e vendas",
  "Localização",
  "Outros",
];
const camposPorCategoria: Record<Categoria, (keyof FiltrosState)[]> = {
  Período: ["dataInicio", "dataFim", "anos"],
  Produtos: [
    "tiposProduto",
    "cores",
    "buscaProduto",
    "categorias",
    "descricoesGenericas",
    "gruposModelo",
    "familias",
  ],
  "Clientes e vendas": [
    "tiposVendaSelecionados",
    "representantes",
    "listasPreco",
    "clientes",
    "clientesBase",
  ],
  Localização: ["regioes", "ufs", "cidades"],
  Outros: ["familiasExcluidas", "buscaGeral"],
};

export const SidebarFilters: React.FC<SidebarFiltersProps> = ({
  filtros,
  setFiltros,
  opcoesFiltros,
  onResetFiltros,
  linhasFiltradas,
  totalLinhasValidas,
  isOpenMobile,
  onCloseMobile,
}) => {
  const drawerRef = useRef<HTMLElement>(null);
  const focusBeforeOpenRef = useRef<HTMLElement | null>(null);
  const [buscasFiltros, setBuscasFiltros] = useState<Record<string, string>>(
    {}
  );
  const [categoria, setCategoria] = useState<Categoria>("Período");
  const [isCompactLayout, setIsCompactLayout] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 1279px)").matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1279px)");
    const updateLayout = () => setIsCompactLayout(mediaQuery.matches);
    updateLayout();
    mediaQuery.addEventListener("change", updateLayout);
    return () => mediaQuery.removeEventListener("change", updateLayout);
  }, []);

  useEffect(() => {
    if (isOpenMobile) {
      if (
        !focusBeforeOpenRef.current &&
        document.activeElement instanceof HTMLElement
      ) {
        focusBeforeOpenRef.current = document.activeElement;
      }
    } else {
      focusBeforeOpenRef.current?.focus();
      focusBeforeOpenRef.current = null;
    }
  }, [isOpenMobile]);

  useEffect(() => {
    if (!isOpenMobile || !isCompactLayout) return;
    const drawer = drawerRef.current;
    const focusable = () =>
      drawer?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
    focusable()?.[0]?.focus();
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawer) return;
      const items = Array.from(focusable() ?? []);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !drawer.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !drawer.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", keepFocusInside);
    };
  }, [isOpenMobile, isCompactLayout]);

  useEffect(() => {
    if (!isOpenMobile || !isCompactLayout || !drawerRef.current) return;
    const drawer = drawerRef.current;
    const dashboard = drawer.closest(".cemag-dashboard");
    if (!dashboard) return;
    const outsideElements = Array.from(dashboard.children).flatMap(child => {
      if (child.contains(drawer)) {
        return Array.from(child.children).filter(
          sibling => !sibling.contains(drawer)
        ) as HTMLElement[];
      }
      return [child as HTMLElement];
    });
    const previousInertStates = outsideElements.map(element => element.inert);
    outsideElements.forEach(element => {
      element.inert = true;
    });
    return () =>
      outsideElements.forEach((element, index) => {
        element.inert = previousInertStates[index];
      });
  }, [isOpenMobile, isCompactLayout]);

  const buscaDoFiltro = (key: string) => buscasFiltros[key] || "";
  const atualizarBuscaFiltro = (key: string, value: string) =>
    setBuscasFiltros(prev => ({ ...prev, [key]: value }));
  const alternarItem = (key: keyof FiltrosState, item: string | number) => {
    setFiltros(prev => {
      const atual = (prev[key] as (string | number)[]) || [];
      return {
        ...prev,
        [key]: atual.includes(item)
          ? atual.filter(value => value !== item)
          : [...atual, item],
      };
    });
  };
  const limparArray = (key: keyof FiltrosState) =>
    setFiltros(prev => ({ ...prev, [key]: [] }));
  const selecionarTudo = (
    key: keyof FiltrosState,
    opcoes: (string | number)[]
  ) => setFiltros(prev => ({ ...prev, [key]: [...opcoes] }));

  const aplicarPreset = (preset: Exclude<PresetData, "Personalizado">) => {
    setFiltros(prev => ({ ...prev, ...intervaloPreset(preset) }));
  };

  const presetAtivo = useMemo<PresetData>(() => {
    const presets: Exclude<PresetData, "Personalizado">[] = [
      "Mês atual",
      "Mês anterior",
      "Últimos 30 dias",
      "Ano atual",
      "Todo o período",
    ];
    return (
      presets.find(preset => {
        const intervalo = intervaloPreset(preset);
        return (
          intervalo.dataInicio === filtros.dataInicio &&
          intervalo.dataFim === filtros.dataFim
        );
      }) ?? "Personalizado"
    );
  }, [filtros.dataInicio, filtros.dataFim]);

  const contarCategoria = (nome: Categoria) => {
    const campos = camposPorCategoria[nome];
    return (
      campos.reduce((total, campo) => {
        const valor = filtros[campo];
        if (Array.isArray(valor)) return total + valor.length;
        if (campo === "dataInicio" || campo === "dataFim") return total;
        return total + (typeof valor === "string" && valor.trim() ? 1 : 0);
      }, 0) +
      (nome === "Período" && (filtros.dataInicio || filtros.dataFim) ? 1 : 0)
    );
  };
  const totalFiltrosAtivos = categorias.reduce(
    (total, nome) => total + contarCategoria(nome),
    0
  );

  const etiquetasAtivas = useMemo(() => {
    const etiquetas: { id: string; label: string; limpar: () => void }[] = [];
    const addArray = (
      key: keyof FiltrosState,
      label: string,
      valores: (string | number)[]
    ) =>
      valores.forEach(valor => {
        etiquetas.push({
          id: `${String(key)}:${String(valor)}`,
          label: `${label}: ${valor}`,
          limpar: () => alternarItem(key, valor),
        });
      });
    if (filtros.dataInicio || filtros.dataFim)
      etiquetas.push({
        id: "periodo",
        label: `Período: ${filtros.dataInicio || "início"} a ${filtros.dataFim || "hoje"}`,
        limpar: () =>
          setFiltros(prev => ({ ...prev, dataInicio: "", dataFim: "" })),
      });
    addArray("anos", "Ano", filtros.anos);
    addArray("tiposProduto", "Tipo", filtros.tiposProduto);
    addArray("cores", "Cor", filtros.cores);
    addArray("categorias", "Categoria", filtros.categorias);
    addArray("descricoesGenericas", "Descrição", filtros.descricoesGenericas);
    addArray("gruposModelo", "Grupo/modelo", filtros.gruposModelo);
    addArray("familias", "Família", filtros.familias);
    addArray(
      "familiasExcluidas",
      "Família excluída",
      filtros.familiasExcluidas
    );
    if (!filtros.considerarTodasFormas)
      addArray(
        "tiposVendaSelecionados",
        "Venda",
        filtros.tiposVendaSelecionados
      );
    addArray("representantes", "Representante", filtros.representantes);
    addArray("listasPreco", "Lista de preço", filtros.listasPreco);
    addArray("clientes", "Cliente", filtros.clientes);
    addArray("clientesBase", "Cliente base", filtros.clientesBase);
    addArray("regioes", "Região", filtros.regioes);
    addArray("ufs", "UF", filtros.ufs);
    addArray("cidades", "Cidade", filtros.cidades);
    const buscaProduto = filtros.buscaProduto || "";
    const buscaGeral = filtros.buscaGeral || "";
    if (buscaProduto.trim())
      etiquetas.push({
        id: "busca-produto",
        label: `Produto: ${buscaProduto}`,
        limpar: () => setFiltros(prev => ({ ...prev, buscaProduto: "" })),
      });
    if (buscaGeral.trim())
      etiquetas.push({
        id: "busca-geral",
        label: `Busca: ${buscaGeral}`,
        limpar: () => setFiltros(prev => ({ ...prev, buscaGeral: "" })),
      });
    return etiquetas;
  }, [filtros, setFiltros]);

  const renderMultiSelect = (
    label: string,
    key: keyof FiltrosState,
    opcoes: (string | number)[],
    limiteExibicao = 80
  ) => {
    const selecionados = (filtros[key] as (string | number)[]) || [];
    const busca = buscaDoFiltro(String(key));
    const opcoesFiltradas = busca.trim()
      ? opcoes.filter(op =>
          String(op)
            .toLocaleLowerCase()
            .includes(busca.trim().toLocaleLowerCase())
        )
      : opcoes;
    return (
      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2 text-slate-300 font-medium">
          <span>{label}</span>
          <div className="flex items-center gap-2">
            {opcoes.length > 0 && (
              <button
                type="button"
                onClick={() => selecionarTudo(key, opcoes)}
                className="text-[10px] text-sky-400 hover:text-sky-300"
              >
                Selecionar tudo
              </button>
            )}
            {selecionados.length > 0 && (
              <button
                type="button"
                onClick={() => limparArray(key)}
                className="text-[10px] text-orange-400 hover:text-orange-300"
              >
                Limpar seleção
              </button>
            )}
          </div>
        </div>
        {opcoes.length > 5 && (
          <div className="relative">
            <input
              type="search"
              value={busca}
              onChange={e => atualizarBuscaFiltro(String(key), e.target.value)}
              placeholder={`Buscar ${label.toLowerCase()}...`}
              className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded pl-7 pr-2 py-1.5 text-[11px] focus:ring-1 focus:ring-orange-500"
            />
            <Search className="w-3 h-3 text-slate-500 absolute left-2 top-2" />
          </div>
        )}
        <div className="max-h-36 overflow-y-auto bg-slate-900/90 border border-slate-800 rounded-lg p-1.5 space-y-1 text-slate-200">
          {opcoesFiltradas.slice(0, limiteExibicao).map(op => (
            <label
              key={String(op)}
              className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800/80 cursor-pointer select-none text-[11px] sm:min-h-0 sm:p-1"
            >
              <input
                type="checkbox"
                checked={selecionados.includes(op)}
                onChange={() => alternarItem(key, op)}
                className="rounded border-slate-700 text-orange-500 focus:ring-orange-500 bg-slate-800"
              />
              <span className="truncate">{String(op)}</span>
            </label>
          ))}
          {opcoesFiltradas.length === 0 && (
            <div className="text-[10px] text-slate-500 p-1">
              Nenhuma opção encontrada
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPeriodo = () => {
    const presets: Exclude<PresetData, "Personalizado">[] = [
      "Mês atual",
      "Mês anterior",
      "Últimos 30 dias",
      "Ano atual",
      "Todo o período",
    ];
    return (
      <div className="space-y-4">
        <section className="space-y-2">
          <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
            Escolha um período
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {presets.map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => aplicarPreset(preset)}
                aria-pressed={presetAtivo === preset}
                className={`min-h-10 rounded-lg border px-2 text-[11px] font-medium transition-colors ${presetAtivo === preset ? "border-orange-500 bg-orange-500/15 text-orange-200" : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"}`}
              >
                {preset}
              </button>
            ))}
            <span
              aria-current={
                presetAtivo === "Personalizado" ? "date" : undefined
              }
              className={`flex min-h-10 items-center justify-center rounded-lg border px-2 text-[11px] font-medium ${presetAtivo === "Personalizado" ? "border-orange-500 bg-orange-500/15 text-orange-200" : "border-slate-700 bg-slate-900 text-slate-300"}`}
            >
              Personalizado
            </span>
          </div>
        </section>
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div>
            <h3 className="text-[11px] font-bold text-slate-200">
              Datas personalizadas
            </h3>
            <p className="mt-1 text-[10px] text-slate-400">
              O intervalo é aplicado automaticamente.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-slate-400">
              Início
              <input
                aria-label="Data inicial"
                type="date"
                value={filtros.dataInicio}
                onChange={e =>
                  setFiltros(prev => ({ ...prev, dataInicio: e.target.value }))
                }
                className="mt-1 w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2 py-2 text-xs focus:ring-1 focus:ring-orange-500"
              />
            </label>
            <label className="text-[10px] text-slate-400">
              Fim
              <input
                aria-label="Data final"
                type="date"
                value={filtros.dataFim}
                onChange={e =>
                  setFiltros(prev => ({ ...prev, dataFim: e.target.value }))
                }
                className="mt-1 w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2 py-2 text-xs focus:ring-1 focus:ring-orange-500"
              />
            </label>
          </div>
        </section>
        {renderMultiSelect("Ano", "anos", opcoesFiltros.anos)}
      </div>
    );
  };

  const renderProdutos = () => (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
          Buscar por produto
        </h3>
        <p className="text-[10px] text-slate-500">
          Código, descrição ou modelo.
        </p>
        <div className="relative">
          <input
            type="text"
            placeholder="Ex.: código da carreta, CBHM, tanque..."
            value={filtros.buscaProduto}
            onChange={e =>
              setFiltros(prev => ({ ...prev, buscaProduto: e.target.value }))
            }
            className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-xs focus:ring-1 focus:ring-orange-500"
          />
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
        </div>
      </div>
      {renderMultiSelect(
        "Tipo de produto",
        "tiposProduto",
        opcoesFiltros.tiposProduto
      )}
      {renderMultiSelect(
        "Cor (carretas/conjuntos)",
        "cores",
        opcoesFiltros.cores
      )}
      {renderMultiSelect("Categoria", "categorias", opcoesFiltros.categorias)}
      {renderMultiSelect(
        "Descrição genérica",
        "descricoesGenericas",
        opcoesFiltros.descricoes
      )}
      {renderMultiSelect(
        "Grupo / modelo",
        "gruposModelo",
        opcoesFiltros.gruposModelo
      )}
      {renderMultiSelect("Família", "familias", opcoesFiltros.familias)}
    </div>
  );

  const renderClientesVendas = () => (
    <div className="space-y-4">
      <section className="space-y-3">
        <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
          Forma de venda
        </h3>
        <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900/60 border border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={filtros.considerarTodasFormas}
            onChange={e =>
              setFiltros(prev => ({
                ...prev,
                considerarTodasFormas: e.target.checked,
              }))
            }
            className="rounded text-orange-500 focus:ring-orange-500"
          />
          <span className="text-[11px] font-medium text-amber-300">
            Considerar todas as formas de venda
          </span>
        </label>
        {!filtros.considerarTodasFormas && (
          <div className="space-y-2">
            <p className="text-[10px] text-slate-400">
              Marque uma ou mais formas de venda.
            </p>
            <div className="relative">
              <input
                type="search"
                value={buscaDoFiltro("tiposVenda")}
                onChange={e =>
                  atualizarBuscaFiltro("tiposVenda", e.target.value)
                }
                placeholder="Buscar forma de venda..."
                className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-[11px]"
              />
              <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2.5" />
            </div>
            <div className="max-h-40 overflow-y-auto bg-slate-900 border border-slate-800 rounded-lg p-1.5 space-y-1">
              {opcoesFiltros.tiposVenda
                .filter(
                  tipo =>
                    !buscaDoFiltro("tiposVenda") ||
                    tipo
                      .toLocaleLowerCase()
                      .includes(buscaDoFiltro("tiposVenda").toLocaleLowerCase())
                )
                .map(tipo => (
                  <label
                    key={tipo}
                    className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800 cursor-pointer text-[11px]"
                  >
                    <input
                      type="checkbox"
                      checked={filtros.tiposVendaSelecionados.includes(tipo)}
                      onChange={() =>
                        alternarItem("tiposVendaSelecionados", tipo)
                      }
                      className="rounded text-orange-500 focus:ring-orange-500"
                    />
                    <span className="truncate text-slate-300">{tipo}</span>
                  </label>
                ))}
            </div>
          </div>
        )}
      </section>
      {renderMultiSelect("Cliente", "clientes", opcoesFiltros.clientes)}
      {renderMultiSelect(
        "Cliente base",
        "clientesBase",
        opcoesFiltros.clientesBase
      )}
      {renderMultiSelect(
        "Representante",
        "representantes",
        opcoesFiltros.representantes
      )}
      {renderMultiSelect(
        "Lista de preço por UF",
        "listasPreco",
        opcoesFiltros.listasPreco
      )}
    </div>
  );

  const renderLocalizacao = () => (
    <div className="space-y-4">
      <p className="text-[10px] text-slate-400">
        Combine região, estado e cidade para localizar as vendas.
      </p>
      {renderMultiSelect("Região", "regioes", opcoesFiltros.regioes)}
      {renderMultiSelect("UF (estado)", "ufs", opcoesFiltros.ufs)}
      {renderMultiSelect("Cidade", "cidades", opcoesFiltros.cidades)}
    </div>
  );

  const renderOutros = () => (
    <div className="space-y-4">
      <section className="space-y-2">
        <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
          Exclusões da análise
        </h3>
        <p className="text-[10px] text-slate-400">
          Remova famílias específicas de todas as análises, como acessórios ou
          códigos avulsos.
        </p>
        <div className="relative">
          <input
            type="search"
            value={buscaDoFiltro("familiasExcluidas")}
            onChange={e =>
              atualizarBuscaFiltro("familiasExcluidas", e.target.value)
            }
            placeholder="Buscar família para excluir..."
            className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2 py-2 text-[11px]"
          />
          <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2.5" />
        </div>
        <div className="max-h-40 overflow-y-auto bg-slate-900 border border-slate-800 rounded-lg p-1.5 space-y-1">
          {opcoesFiltros.familias
            .filter(
              fam =>
                !buscaDoFiltro("familiasExcluidas") ||
                fam
                  .toLocaleLowerCase()
                  .includes(
                    buscaDoFiltro("familiasExcluidas").toLocaleLowerCase()
                  )
            )
            .map(fam => (
              <label
                key={fam}
                className="flex min-h-9 items-center gap-2 p-1.5 rounded hover:bg-slate-800 cursor-pointer text-[11px]"
              >
                <input
                  type="checkbox"
                  checked={filtros.familiasExcluidas.includes(fam)}
                  onChange={() => alternarItem("familiasExcluidas", fam)}
                  className="rounded text-red-500 focus:ring-red-500"
                />
                <span
                  className={
                    filtros.familiasExcluidas.includes(fam)
                      ? "text-red-400 line-through truncate"
                      : "text-slate-300 truncate"
                  }
                >
                  {fam}
                </span>
              </label>
            ))}
        </div>
      </section>
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[10px] text-slate-400">
        A busca geral do dashboard fica no topo da página e também aparece entre
        os filtros ativos.
      </div>
    </div>
  );

  const conteudoCategoria: Record<Categoria, () => React.ReactNode> = {
    Período: renderPeriodo,
    Produtos: renderProdutos,
    "Clientes e vendas": renderClientesVendas,
    Localização: renderLocalizacao,
    Outros: renderOutros,
  };
  const iconesCategoria: Record<Categoria, React.ReactNode> = {
    Período: <CalendarDays className="h-4 w-4 shrink-0" />,
    Produtos: <Package className="h-4 w-4 shrink-0" />,
    "Clientes e vendas": <Users className="h-4 w-4 shrink-0" />,
    Localização: <MapPin className="h-4 w-4 shrink-0" />,
    Outros: <SlidersHorizontal className="h-4 w-4 shrink-0" />,
  };

  return (
    <>
      <aside
        ref={drawerRef}
        id="cemag-filter-drawer"
        role={isCompactLayout ? "dialog" : "complementary"}
        aria-label="Painel de filtros"
        aria-modal={isCompactLayout && isOpenMobile ? true : undefined}
        aria-hidden={!isOpenMobile}
        inert={!isOpenMobile}
        className={`cemag-filter-dark fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden border-r border-slate-800 bg-[#0B0D10] text-slate-100 shadow-2xl transition-[transform,width,opacity] duration-200 ease-out xl:sticky xl:inset-x-auto xl:top-32 xl:bottom-auto xl:z-20 xl:h-[calc(100dvh-8rem)] xl:w-0 xl:shrink-0 xl:translate-x-0 xl:opacity-0 xl:shadow-none ${isOpenMobile ? "translate-x-0 xl:w-[min(48vw,760px)] xl:opacity-100 xl:shadow-2xl" : "-translate-x-full xl:pointer-events-none"}`}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-[#111418] px-4 py-3 sm:px-6 xl:rounded-t-2xl">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10">
              <Filter className="h-5 w-5 text-orange-400" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  Filtros
                </h2>
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-orange-300">
                  {totalFiltrosAtivos} ativos
                </span>
              </div>
              <p className="mt-0.5 hidden text-xs text-slate-400 sm:block">
                Refine os resultados por período, produto, cliente ou local.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onResetFiltros}
              className="min-h-10 rounded-lg px-3 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Restaurar padrões
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Fechar filtros"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="filter-mobile-status flex shrink-0 items-center justify-between border-b border-slate-800 bg-[#0E1115] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>Resultados atualizados automaticamente</span>
          </div>
          <div className="text-right text-xs">
            <strong className="text-white">
              {linhasFiltradas.toLocaleString("pt-BR")}
            </strong>
            <span className="text-slate-500">
              {" "}
              de {totalLinhasValidas.toLocaleString("pt-BR")} registros
            </span>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
          <nav
            aria-label="Categorias de filtros"
            className="shrink-0 border-b border-slate-800 bg-[#0E1115] xl:max-h-full xl:w-52 xl:overflow-y-auto xl:border-b-0 xl:border-r xl:p-3"
          >
            <p className="hidden px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 xl:block">
              Categorias
            </p>
            <div className="flex gap-2 overflow-x-auto px-3 py-2 scrollbar-thin xl:flex-col xl:overflow-visible xl:p-0">
              {categorias.map(nome => {
                const count = contarCategoria(nome);
                const ativo = categoria === nome;
                return (
                  <button
                    key={nome}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setCategoria(nome)}
                    className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl border px-3 text-left text-xs font-semibold transition-colors xl:w-full ${ativo ? "border-orange-500/40 bg-orange-500/10 text-orange-200" : "border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-900 hover:text-slate-100"}`}
                  >
                    <span
                      className={ativo ? "text-orange-400" : "text-slate-500"}
                    >
                      {iconesCategoria[nome]}
                    </span>
                    <span className="whitespace-nowrap xl:flex-1">{nome}</span>
                    {count > 0 && (
                      <span
                        className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] ${ativo ? "bg-orange-500/20 text-orange-200" : "bg-slate-800 text-slate-400"}`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              <section
                aria-label="Filtros aplicados"
                className="mb-5 rounded-xl border border-slate-800 bg-[#101317] p-3 sm:p-4"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Filtros aplicados
                  </h3>
                  {etiquetasAtivas.length > 0 && (
                    <span className="text-[10px] text-slate-500">
                      Toque em um item para remover
                    </span>
                  )}
                </div>
                {etiquetasAtivas.length ? (
                  <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
                    {etiquetasAtivas.map(tag => (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={tag.limpar}
                        title={`Remover ${tag.label}`}
                        className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-lg border border-slate-700 bg-[#191D22] px-2.5 py-1 text-left text-[10px] text-slate-200 transition-colors hover:border-orange-500/70 hover:bg-orange-500/10"
                      >
                        <span className="truncate">{tag.label}</span>
                        <X className="h-3 w-3 shrink-0 text-slate-500" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Nenhum filtro selecionado. Escolha uma categoria para
                    começar.
                  </p>
                )}
              </section>
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
                  Painel de análise
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">
                  {categoria}
                </h3>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  {categoria === "Período"
                    ? "Escolha quando as vendas aconteceram."
                    : categoria === "Produtos"
                      ? "Encontre uma carreta, família, modelo ou tipo de produto."
                      : categoria === "Clientes e vendas"
                        ? "Refine por comprador, representante ou forma de venda."
                        : categoria === "Localização"
                          ? "Veja os resultados por região, estado e município."
                          : "Ajuste exclusões aplicadas a todas as análises."}
                </p>
              </div>
              <section
                id="filter-category-panel"
                aria-label={`Filtros de ${categoria}`}
                className="rounded-2xl border border-slate-800 bg-[#11151A] p-3 sm:p-4"
              >
                {conteudoCategoria[categoria]()}
              </section>
              <p className="mt-4 pb-3 text-center text-[10px] text-slate-500">
                Filtros sem seleção consideram todos os itens.
              </p>
            </div>
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-800 bg-[#111418] p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] xl:hidden">
          <button
            type="button"
            onClick={onCloseMobile}
            className="flex min-h-12 w-full items-center justify-between rounded-xl bg-orange-600 px-4 text-sm font-bold text-white shadow-lg shadow-orange-950/30 transition-colors hover:bg-orange-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300"
          >
            <span>Ver resultados</span>
            <span className="rounded-lg bg-black/20 px-2.5 py-1 text-xs">
              {linhasFiltradas.toLocaleString("pt-BR")}
            </span>
          </button>
        </footer>
      </aside>
    </>
  );
};
