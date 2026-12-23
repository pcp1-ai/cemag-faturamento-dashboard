# Catálogo controlado de interpretação do chat

## Intenção

Tornar o chat comercial mais consistente para perguntas em português e erros comuns de digitação, mantendo respostas reproduzíveis sobre a base CEMAG. Perguntas equivalentes devem produzir a mesma consulta; códigos de produtos e nomes de clientes devem continuar sendo tratados como valores exatos da base.

## Abordagens consideradas

- **Catálogo controlado de termos, intenções e typos (selecionado):** centraliza sinônimos, padrões de consulta e correções contextuais conhecidas. É explícito, revisável e protege códigos e nomes.
- **Correspondência aproximada livre:** cobre mais variações automaticamente, mas pode transformar códigos ou nomes comerciais em outros valores.
- **Continuar acrescentando expressões regulares no parser:** exige pouca estrutura no início, mas espalha regras e cria sobreposições difíceis de revisar.

## Comportamento

- Manter um vocabulário central com termo canônico, sinônimos, campo/métrica, intenções aceitas e ambiguidades conhecidas.
- Organizar intenções para totais, rankings, agrupamentos por dia/mês/ano, comparações, períodos relativos, última movimentação e filtros dimensionais.
- Corrigir typos apenas em contexto inequívoco da intenção. Por exemplo, reconhecer “sau” como “saiu” em uma pergunta sobre “última vez”, sem reescrever o restante da pergunta.
- Preservar identificadores, códigos de produto, nomes de clientes e representantes para correspondência contra os valores reais da planilha; sem busca aproximada genérica nesses valores.
- Exigir os filtros informados e retornar esclarecimento ou indisponibilidade quando uma dimensão ou métrica não puder ser reconhecida. Não ampliar a consulta silenciosamente.
- Usar `BAI_MOVIMENTAC` como data de saída nas perguntas sobre última carga/movimentação.

## Exemplos que devem ser cobertos

- “Qual foi o melhor dia de faturamento do mês passado?” → filtrar o mês anterior e retornar o dia com maior faturamento.
- “Em qual mês tivemos maior venda da família X?” → filtrar a família X e retornar o mês de maior faturamento.
- “Última vez que saiu uma FA2A” → localizar a família/código FA2A e retornar os pedidos na data mais recente de `BAI_MOVIMENTAC`.
- “Última vez que saiu?” → pedir o modelo ou código da carreta.

## Limites

- Não usar LLM nem serviço externo para interpretar perguntas.
- Não corrigir automaticamente identificadores de negócio nem inventar sinônimos com base em similaridade textual.
- Não alterar a definição de faturamento, quantidade, lucro ou data de emissão.

## Mudanças previstas

Organizar `shared/chatDictionary.ts` e/ou criar um catálogo compartilhado para intenções e typos contextuais; adaptar `server/chatBaseQuery.ts` para consumir esse catálogo; manter o formato de resposta em `server/chatResponse.ts`. A implementação seguirá os padrões e contratos existentes.

## Escolhas deixadas para a implementação

- Reaproveitar o dicionário atual quando suas definições forem suficientes e separar somente os padrões de intenção que hoje estão embutidos no parser.
- Manter a interpretação determinística e devolver uma explicação curta quando uma consulta não puder ser resolvida com segurança.
