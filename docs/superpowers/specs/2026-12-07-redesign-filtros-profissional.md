# Redesign do painel de filtros CEMAG

## Objetivo

Transformar o painel de filtros em uma ferramenta mais clara e profissional para uso diário no dashboard, com boa leitura no computador e no celular. A referência é a apresentação de produtos e a hierarquia visual do site da CEMAG, adaptadas à interface escura já usada no dashboard.

## Estrutura visual

### Computador

- Abrir um painel lateral amplo, com navegação vertical por categoria à esquerda e os controles da categoria à direita.
- Mostrar no cabeçalho o título, a quantidade de resultados e as ações de limpar/fechar.
- Manter resumo dos filtros ativos em chips compactos, com remoção individual.
- Categorias: Período, Produtos, Clientes e vendas, Localização e Outros.
- Exibir contagem ao lado de cada categoria.

### Celular

- Usar a tela inteira para filtros, com cabeçalho fixo, categorias acessíveis em uma faixa horizontal e conteúdo rolável.
- Fixar na parte inferior a ação “Ver resultados”, junto à contagem atual, para fechar o painel depois de conferir os resultados.
- Manter controles com alvos de toque confortáveis, rótulos explícitos e sem depender de hover.
- Preservar fechamento pelo botão, tecla Escape e retorno de foco. Como a tela de filtros ocupa toda a viewport, não há uma área externa para fechar por clique no fundo.
- Manter as categorias acessíveis em telas baixas, permitindo rolagem da navegação e do conteúdo.
- Isolar o conteúdo de fundo e conter o foco enquanto o painel modal estiver aberto no celular; atualizar esse comportamento quando a largura da janela mudar.

## Direção visual

- Base em grafite e preto, com cartões em tons escuros e bordas discretas.
- Laranja CEMAG para seleção, ação principal e foco.
- Verde apenas para estado positivo/resultado, sem competir com a ação principal.
- Títulos curtos, agrupamento consistente, espaços maiores entre grupos e descrições pequenas somente quando ajudam a decidir.
- Evitar listas de filtros concorrendo na mesma tela; mostrar uma categoria por vez.

## Usabilidade dos controles

- Períodos comuns em botões compactos; datas personalizadas ficam num bloco claro com início e fim.
- Filtros com muitas opções usam busca, seleção múltipla e ação de limpar no próprio grupo.
- Chips resumem as escolhas atuais e removem somente o item escolhido.
- A busca geral do dashboard continua no cabeçalho da página.
- Alterações seguem aplicando imediatamente aos dados, como hoje. “Ver resultados” encerra a interação no celular; não cria um estado de edição separado.
- O botão de limpar filtros permanece sempre acessível.

## Limites

- Não mudar regras de filtragem, agregações, dados ou cálculos.
- Preservar filtros e seleções ao mudar de categoria.
- Preservar o período padrão e os atalhos já implementados.
- Manter compatibilidade com `FiltrosState` e a integração atual de `Home.tsx`.
- Preservar a paleta escura do painel mesmo quando o restante do dashboard estiver no tema claro.

## Aprovação

Esta proposta define a estrutura antes da implementação. A implementação começa após aprovação do usuário.
