# Busca de Carretas, Calendário e Metas

## Objetivo

Permitir localizar uma carreta pelo código/descrição e consultar todo o histórico comercial disponível; tornar os dias úteis configuráveis para a empresa; e administrar metas mensais pelo site.

## Abordagem escolhida

Busca global no cabeçalho, aplicada às linhas e análises do painel, mais um resumo detalhado dos registros encontrados. Calendário e metas ficam em uma aba auxiliar da planilha central, mas usuários os administram pelo site. A conta `pcp1@cemag.com.br` é a única autorizada a alterar esses dados.

## Requisitos

- Busca geral textual deve localizar correspondências em produto/carreta, descrição e classe, cliente/código, pedido/nota, cidade/UF, representante e forma de venda.
- Ao filtrar uma carreta, exibir os registros com data de movimentação (fallback de emissão), valor faturado/preço unitário, quantidade, pedido, cliente, município/UF e representante; resumir datas, locais, clientes e valores.
- Mostrar dias úteis da empresa configuráveis, com segunda a sexta como padrão. Excluir feriados aplicáveis no Brasil, Ceará e Fortaleza e paralisações adicionadas no site.
- O calendário é compartilhado; somente `pcp1@cemag.com.br` pode editar semana de trabalho, feriados e paralisações.
- Administradores cadastram/alteram metas por mês e ano em formulário no site; a edição não depende de importar CSV ou editar planilha manualmente. As metas são compartilhadas.
- Apresentar faturamento total realizado sem alteração e também médias por dia útil. Projeções do mês e ritmo necessário para meta usam os dias úteis transcorridos/restantes do calendário configurado.
- Comparativos de meses/anos devem informar dias úteis e permitir comparação de médias diárias, evitando comparar meses de durações operacionais diferentes como se fossem equivalentes.
- O Sheets service account passa de leitura para escopo de planilhas com escrita; a permissão efetiva continua limitada à planilha compartilhada com essa conta. Se a aba de configuração não existir, o backend autorizado a cria.
- A API valida sessão e papel de administrador no servidor, além da restrição de interface.

## Limites e definições

- A base é comercial, não um sistema de expedição: “saída” significa movimentação registrada em `BAI_MOVIMENTAC`, com fallback para `BAI_EMISSAO` quando a movimentação está vazia.
- O preço exibido vem de `BAI_TOTAL / BAI_QUANTIDADE` para cada linha com quantidade positiva; também se mostra o total de faturamento da linha. Isso evita chamar o faturamento total do pedido de preço da carreta.
- Feriados legais recorrentes são pré-carregados; pontos facultativos não contam como feriado automaticamente. O administrador pode cadastrar feriados extraordinários e paralisações da empresa.
- A unidade operacional é CEMAG Fortaleza; feriados municipais de outras cidades não serão inferidos automaticamente a partir da cidade do cliente.

## Critérios de aceite

1. Uma busca por um código/modelo atualiza linhas, indicadores e análises de todo o painel e mostra a ficha com datas, valores e locais.
2. Uma data em dia não útil ou feriado pode ser reconhecida na ficha e nos cálculos, conforme a configuração ativa.
3. O administrador consegue editar dias da semana, incluir/remover datas e cadastrar/editar metas mensais; alterações aparecem para outros usuários depois de recarregar os dados.
4. Usuário comum consulta configurações, mas não as modifica; tentativa direta à API sem papel administrativo é recusada.
5. Métricas absolutas permanecem totais reais; médias e projeções usam o calendário compartilhado e distinguem dias úteis decorridos, previstos e restantes.
