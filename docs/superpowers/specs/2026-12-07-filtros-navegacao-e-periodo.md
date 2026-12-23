# Design: navegação de filtros e período

## Objetivo

Simplificar o painel de filtros do dashboard para que a equipe encontre e combine filtros com menos rolagem e entenda rapidamente o que está aplicado.

## Abordagem escolhida

Organizar o painel lateral em abas por assunto: **Período**, **Produtos**, **Clientes e vendas**, **Localização** e **Outros**. Cada aba mostra apenas os filtros relacionados e pode exibir um contador de filtros ativos. O painel mantém o comportamento atual de filtragem global, com os filtros aplicados afetando os indicadores, tabelas e análises.

No topo do painel, mostrar os filtros ativos como etiquetas removíveis e oferecer uma ação única para limpar os filtros. Manter a busca geral do dashboard e o acesso ao painel pelo botão “Filtros”.

## Filtro de data

Na aba **Período**, oferecer atalhos **Mês atual**, **Mês anterior**, **Últimos 30 dias**, **Ano atual**, **Todo o período** e **Personalizado**. A opção personalizada apresenta campos de início e fim e confirma o intervalo selecionado. Todo o período remove os limites de data. Os atalhos atualizam os mesmos limites globais existentes e usam a data de movimentação, com o fallback já aplicado para emissão.

## Alternativas consideradas

- **Abas por categoria (escolhida):** reduz a quantidade de controles visíveis e mantém assuntos separados; exige trocar de aba para combinar filtros de grupos diferentes.
- **Seções recolhíveis num painel único:** deixa todos os grupos acessíveis numa tela, mas continua dependendo de rolagem vertical.

## Limites e chamadas de implementação

- Não alterar regras de filtragem ou cálculos analíticos.
- Preservar os valores, seleções e filtros já existentes ao trocar de categoria.
- A busca geral continua disponível no topo da página; a busca de produto fica no grupo Produtos.
- Manter acessibilidade por teclado e suporte ao painel móvel atual.
- A seleção inicial permanece no mês atual; digitar na busca geral continua expandindo para o histórico completo conforme o comportamento recente.

## Aprovação

Este documento define a proposta para a próxima etapa. A implementação começa após aprovação do usuário.
