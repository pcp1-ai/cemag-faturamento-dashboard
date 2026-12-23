# Comparativos de vendas e linguagem visual — Design

## Objetivo

Deixar as comparações comerciais mais fáceis de entender no computador e no celular. A tela deve responder rapidamente quais meses melhoraram, como o resultado se distribuiu ao longo dos dias e quais dimensões explicam as mudanças, sem obrigar a equipe a navegar por vários gráficos e controles ao mesmo tempo.

## Situação atual

- As abas `Mês a mês` e `Ano a ano` ficam entre muitas abas da área Vendas.
- O comparativo mensal agrega `dadosFiltrados`, portanto o intervalo global de datas também limita os meses disponíveis.
- A seleção mensal inicia com até quatro meses recentes, e depende da existência de dados para cada mês.
- O comparativo anual aplica as datas globais ao mês/dia de cada ano; isso pode esconder meses recentes ou mudar o conjunto disponível.
- Já existe calendário empresarial compartilhado com feriados de Fortaleza/Ceará, fechamentos extraordinários, exceções de expediente e metas mensais. A comparação deve reutilizar essas regras em vez de criar um segundo calendário.
- O projeto já oferece métricas, agregações por dia/mês e detalhamento de vendas; a proposta reorganiza o acesso e define o período comparativo, sem substituir a fonte Google Sheets.

## Direção aprovada

- **Paleta A — CEMAG:** carvão/grafite escuro, laranja CEMAG como cor de ação e destaque, branco/cinza para leitura, verde para resultado favorável e vermelho para desfavorável. Azul ou violeta ficam reservados para séries de comparação, sem competir com a cor principal.
- **Modo inicial — Executivo:** resumo e comparações principais primeiro; recursos de investigação aparecem em modos próprios e detalhes sob demanda.
- **Responsivo:** no desktop, navegação e controles compactos com conteúdo amplo; no celular, cartões empilhados, seletor de meses rolável e ações importantes acessíveis sem rolagem horizontal.
- **Navegação por modos:** `Visão executiva`, `Calendário` e `Explorar`. São modos de uma mesma análise, não três páginas cheias de widgets concorrentes.

## Comportamento dos períodos

### Janela inicial mensal

- Ao abrir a comparação mensal, selecionar os seis meses-calendário mais recentes, incluindo o mês atual, independentemente dos filtros globais de data e ano. A lista é criada pelo calendário, não pelas linhas retornadas, então meses sem movimento continuam visíveis.
- Os meses podem ser adicionados/removidos pelo usuário; também deve existir uma ação clara para restaurar os seis mais recentes.
- Se um mês não tiver linhas, mantê-lo na janela e identificá-lo como `Sem registros` em vez de representar ausência como faturamento zero.
- Não deixar a disponibilidade do mês ser determinada pela seleção de outros meses no seletor.
- Todos os filtros comerciais globais continuam incidindo sobre os valores comparados, incluindo busca textual, tipo/forma de venda, produto/família, cliente, carreta, município/UF e representante. Filtros globais de data e ano não limitam a janela mensal nem a lista de anos do comparativo; os controles de período próprios da comparação determinam esse recorte.
- O mês atual é parcial até a maior data de emissão da base carregada no mês atual; mostrá-la separadamente do horário de atualização da planilha. Comparar a série diária até o mesmo número de dia nos meses de referência, indicando `parcial` quando aplicável. Se o mês de comparação tiver menos dias, comparar até o último dia existente.

### Comparação anual e por dia

- Os anos devem usar os números dos meses selecionados na comparação mensal e uma seleção de anos própria. Filtros globais de data e ano não restringem essa comparação.
- A opção `Meses equivalentes` deve respeitar os meses selecionados e, no mês corrente, limitar cada ano ao mesmo dia de corte; indicar claramente quando o resultado é parcial.
- O modo diário permite alternar entre curva diária e calendário/heatmap. A comparação diária pode selecionar um mês e seu mês homólogo de outro ano ou dois meses escolhidos.
- A planilha de faturamento não fornece metadados de cobertura diária. Dentro do intervalo mínimo/máximo de emissão da base carregada, um dia sem lançamentos será tratado como sem movimento (zero); datas fora desse intervalo serão mostradas como sem cobertura. Exibir a data de atualização e essa regra junto à análise para não confundir ausência de venda com atraso de carga.

## Estrutura da experiência

### 1. Visão executiva (inicial)

- Título curto, métrica selecionável e seletor de período em uma única faixa.
- Comparação de seis meses com gráfico mensal legível, sem cores excessivas.
- Cartões enxutos para total, variação absoluta/percentual, média por dia útil e mês de maior/menor faturamento.
- Área `O que mudou?` com principais altas e quedas por dimensão, expansível para cliente, família/produto, carreta, município/região e representante.
- Estado vazio e estado de carregamento explicam claramente a ausência de registros ou de cobertura.

### 2. Calendário

- Heatmap mensal e série diária para localizar os dias de pico, queda ou ausência de movimento.
- Clique/teclado em um dia abre os registros correspondentes com data, documento/pedido, cliente, produto/carreta, preço, município e representante, conforme colunas disponíveis na base.
- Mostrar faturamento do dia e média por dia útil, calculados com os dias da semana, feriados embutidos e fechamentos/exceções configurados no calendário empresarial existente.
- Deixar feriados e fechamentos reconhecíveis; fornecer acesso à configuração administrativa existente sem duplicar seus controles no comparativo.

### 3. Explorar

- Tabela detalhada e agrupamentos por dimensões, com ordenação e exportação CSV/Excel.
- O mesmo conjunto de filtros e meses deve ser preservado ao alternar de modo.
- Ações complementares ficam em `Mais`/menus contextuais ou painéis expansíveis, evitando exibir todos os recursos simultaneamente.

## Funções incluídas

1. Seletor flexível de meses, com seis meses recentes pré-selecionados.
2. Comparação justa de meses parciais por dias equivalentes.
3. Ritmo normalizado por dias úteis do calendário da empresa.
4. Calendário compartilhado e fechamento extraordinário já existente.
5. Destaques das maiores altas e quedas por dimensão.
6. Acesso do dia ao detalhe das vendas.
7. Salvar combinações de análise para reabrir depois.
8. Exportar a comparação e seus detalhes.
9. Alertas de variação relevantes.

Para a primeira versão, proposta: análises salvas e regras de alerta no navegador do usuário (persistem naquele navegador, sem sincronização entre pessoas/dispositivos); alertas aparecem no painel e são calculados a partir da comparação atual. O usuário escolhe o indicador e o limite de variação; não há envio por e-mail. Calendário e metas continuam compartilhados conforme implementação existente, com as permissões administrativas já configuradas, sem assumir um endereço de e-mail diferente do que o sistema autoriza.

## Regras de análise e consistência

- As somas e contagens devem reutilizar os dados normalizados e definições de métricas já presentes no sistema.
- Não calcular ticket ou preço médio por uma divisão diferente da métrica vigente; rotular cada indicador com sua unidade e denominador.
- Indicadores por dia útil usam os dias úteis empresariais dentro do período e aplicam regras de fechamento/exceção; não inferir faturamento fora do intervalo coberto pela base carregada.
- Variação percentual com base zero aparece como `—`/`Sem base`, não como infinito ou percentual enganoso.
- Indicadores e exportações devem carregar a mesma janela, filtro e data de atualização.
- Não usar dados externos como substituto da base interna de faturamento.

## Visual e acessibilidade

- Hierarquia tipográfica clara: título, resumo dos filtros, indicadores, tendência, explicação e detalhe.
- Laranja é destaque de marca/ação, não preenchimento de todos os gráficos; cores de série mantêm contraste adequado no fundo escuro.
- Estados favorável/desfavorável usam cor e texto/ícone, não apenas cor.
- Controles possuem rótulos acessíveis, foco visível e alvo de toque adequado; gráfico também deve ter resumo tabular.
- No celular, sem conteúdo essencial cortado por rolagem horizontal; seletor de mês e filtros usam rolagem/painel próprio.

## Escopo da atualização visual

Atualizar a linguagem visual compartilhada (tokens de cor, tipografia, espaçamento, cartões e estados) para dar unidade ao site. A prioridade funcional desta etapa são as comparações mensal/anual, o calendário e a navegação entre executivo e exploração. Não redesenhar a lógica de previsão, integrações externas, chat ou controles administrativos fora do necessário para reutilizar os padrões visuais.

## Fora do escopo nesta etapa

- Alterar fonte de dados, esquema da planilha ou fórmulas contábeis.
- Criar um novo calendário ou novas regras de feriados.
- Enviar alertas por e-mail/WhatsApp.
- Redefinir o significado de ticket médio, faturamento ou quantidade.
- Publicar/deployar sem revisão do resultado e pedido explícito posterior.

## Critérios de aceite

- Ao abrir a comparação, os seis meses disponíveis mais recentes, incluindo mês corrente, estão selecionados mesmo quando o filtro global de data cobre outro intervalo.
- O usuário adiciona/remove meses e restaura a seleção padrão sem perder os demais filtros.
- O mês atual e comparações incompletas mostram data de corte e tratamento de dias equivalentes.
- Os modos executivo, calendário e explorar apresentam o mesmo contexto de análise e filtros.
- Um dia abre os registros daquele dia e o resumo diário segue o calendário empresarial existente.
- Estados sem dados, sem base comparável e sem cobertura são distintos de valores zero.
- A comparação funciona em telas estreitas sem controles ou informações essenciais inacessíveis.
- Exportação reproduz a janela e filtros ativos, inclui todos os registros subjacentes (não apenas linhas visíveis/paginadas) e registra métrica, intervalo, filtros e data da atualização em cabeçalho/aba de resumo.

## Notas para implementação

- A comparação diária/calendário será construída a partir de `data_emissao` e dos campos da base normalizada; document/pedido e dimensões devem usar os nomes existentes no modelo. Preço unitário é derivado de faturamento dividido por quantidade e só pode ser exibido quando a quantidade for maior que zero.
- O heatmap, a seleção de datas e o detalhe diário são componentes novos; aproveitar o modelo e as utilidades existentes em vez de criar outra fonte de verdade.
- O detalhe poderá agrupar por família, produto/carreta, cliente, município/região e representante quando esses campos estiverem presentes na linha normalizada.

## Aprovação

Paleta CEMAG escura aprovada pelo usuário. Esta especificação descreve o escopo proposto; implementação começa após a revisão e aprovação explícita deste documento.
