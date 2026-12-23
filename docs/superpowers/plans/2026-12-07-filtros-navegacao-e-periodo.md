# Filtros por categoria e atalhos de período — Plano de implementação

> **Para agentes executores:** usar a sub-habilidade `superpowers:executing-plans` para executar este plano no próprio workspace.

**Objetivo:** tornar o painel de filtros mais fácil de navegar e permitir escolher períodos comuns com um clique.

**Arquitetura:** manter o drawer atual e o estado `FiltrosState`; reorganizar os controles em abas locais por categoria, com contadores de filtros ativos e etiquetas removíveis. Presets de data atualizam `dataInicio` e `dataFim`, sem mudar as regras de filtragem em `Home.tsx`.

**Stack:** React, TypeScript, Tailwind e lucide-react já usados no projeto.

**Spec:** `docs/superpowers/specs/2026-12-07-filtros-navegacao-e-periodo.md`

## Restrições globais

- Preservar os filtros e as seleções existentes ao alternar categorias.
- Manter busca geral no topo, busca de produto na categoria Produtos e acesso atual ao drawer.
- Preservar teclado, painel móvel e filtragem global já existente.
- Período inicial segue sendo o mês atual; busca geral mantém o comportamento de ampliar a pesquisa ao histórico.

## Foco da revisão

- Trocar de categoria não limpa valores já selecionados.
- Todo o período limpa apenas os limites de data e não altera os demais filtros.
- Presets usam datas locais, evitando deslocamento de dia por UTC.
- No mobile, categorias e campos permanecem navegáveis sem overflow horizontal indevido.
- Remover uma etiqueta altera apenas o filtro correspondente.

---

### Tarefa 1: Agrupar e navegar os filtros por categoria

**Arquivos:**
- Modificar `client/src/components/SidebarFilters.tsx`

**Interfaces:**
- Consumir a interface atual `FiltrosState` e `setFiltros`.
- Manter `onResetFiltros`, contagens de linhas e estado de abertura móvel existentes.

- [ ] Criar categorias locais: Período, Produtos, Clientes e vendas, Localização e Outros.
- [ ] Mover cada controle atual para uma categoria, sem mudar nomes de campos, valores ou callbacks de filtragem.
- [ ] Mostrar contador por categoria e total de filtros ativos; a contagem considera valores selecionados, busca de produto e busca geral.
- [ ] Exibir filtros ativos em etiquetas removíveis. Ao remover uma etiqueta, limpar somente o campo associado.
- [ ] Manter ação “Limpar filtros” visível no cabeçalho do painel e preservar o comportamento móvel.

### Tarefa 2: Adicionar atalhos e seleção personalizada de datas

**Arquivos:**
- Modificar `client/src/components/SidebarFilters.tsx`

**Interfaces:**
- Usar os campos existentes `dataInicio` e `dataFim` de `FiltrosState`.

- [ ] Adicionar atalhos Mês atual, Mês anterior, Últimos 30 dias, Ano atual e Todo o período.
- [ ] Calcular as datas no fuso local com `getFullYear`, `getMonth` e `getDate`; serializar como `YYYY-MM-DD`.
- [ ] Todo o período define `dataInicio` e `dataFim` como strings vazias.
- [ ] Incluir opção Personalizado com campos de início e fim que atualizam o intervalo selecionado.
- [ ] Indicar qual preset corresponde ao intervalo atual; intervalos manuais sem correspondência aparecem como Personalizado.

### Tarefa 3: Alinhar o cabeçalho e filtros ativos

**Arquivos:**
- Modificar `client/src/components/SidebarFilters.tsx`
- Consultar `client/src/pages/Home.tsx` apenas para preservar o acionador e filtros resumidos no cabeçalho.

- [ ] Garantir que os contadores do painel reflitam os filtros ativos sem duplicar contagens de arrays.
- [ ] Preservar o acionador “Filtros”, o fechamento por Escape e o reset já usados pela página.
- [ ] Revisar visualmente navegação desktop e móvel e confirmar que seleção de intervalo e etiquetas permanecem legíveis.

## Verificação

Não adicionar nem executar testes automatizados nesta tarefa. Fazer revisão estática do diff e confirmar manualmente os fluxos quando a interface estiver disponível.
