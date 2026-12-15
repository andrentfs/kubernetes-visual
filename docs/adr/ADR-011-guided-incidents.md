# ADR-011 — Laboratório de incidentes guiados por evidências

- **Status:** aceita e implementada em 12/12/2026
- **Escopo:** [Fase 3, T1 e T2](../IMPLEMENTATION_PLAN.md#fase-3--troubleshooting)
- **Relacionadas:** [ADR-002](ADR-002-file-structure.md), [ADR-004](ADR-004-simulation-engine.md), [ADR-008](ADR-008-retrieval-and-spaced-review.md) e [ADR-012](ADR-012-terminal-sessions.md)

## Contexto

A lição `trouble` ensina diagnóstico em 11 passos. No quinto, o título explica o problema e o diagrama já mostra `app=wbe` ao lado dos pods com `app=web`. Para praticar, o aluno precisa descobrir essa divergência. Ocultar apenas o parágrafo explicativo manteria a resposta nas etiquetas.

Há também um limite pedagógico em repetir sempre o mesmo chamado. Se toda falha de acesso for um erro no seletor, basta decorar uma correção. Começamos com dois casos que tenham o mesmo enunciado e exijam decisões diferentes.

## Decisão

Manter a lição intacta. Oferecer um laboratório opcional por link direto e pela aula, com rota `#sim/incident/<id>` e carregamento sob demanda. A tentativa começa com um cliente, um Service, os pods e o acesso falhando. O aluno explora o problema pelo terminal simulado.

### O que muda na tela

| Etapa | Ação do aluno | Resposta do laboratório |
|---|---|---|
| Abrir | Ler o chamado e observar a falha. | Mostrar só o que o chamado informa. O título, as sugestões, a legenda e os nomes acessíveis preservam a investigação. |
| Investigar | Consultar recursos em qualquer ordem. | Destacar no diagrama o recurso consultado. Associar cada dado descoberto à linha que o revelou, com alternativa textual e acesso por teclado. |
| Comparar | Confrontar o seletor com os rótulos e a prontidão. | Mostrar os valores observados lado a lado. Campos desconhecidos continuam sem valor. A conclusão fica com o aluno. |
| Diagnosticar | Escolher uma hipótese e identificar o dado que a sustenta. | Se a explicação conflitar com a evidência, apontar a contradição e permitir nova consulta. Se for coerente e correta, liberar a correção. |
| Corrigir | Escolher uma alteração entre opções plausíveis. | Aplicar a ação prevista ao estado simulado. Uma escolha inadequada mantém a falha e permite nova tentativa. |
| Verificar | Conferir o estado atualizado e repetir o acesso. | Concluir quando a nova evidência confirmar a recuperação e a requisição funcionar. Mostrar o antes e o depois, a causa e o link para a aula. |

**Dica.** Oferecer uma pista de investigação a qualquer momento. Uma possibilidade é “Compare o que o Service procura com o que os pods anunciam.” A dica libera as hipóteses e marca a tentativa como assistida. O aluno ainda precisa consultar o dado que justifica a escolha, corrigir e verificar a recuperação. O resumo distingue os caminhos assistido e independente.

### Regra de avanço

Substituir a antiga contagem de comandos de T1 por evidências distintas. Sem dica, as hipóteses ficam disponíveis quando o aluno reunir os fatos exigidos pelo caso. No caso 01, os três fatos se referem ao namespace `default`.

1. O Service `web` está sem destinos prontos.
2. Seu seletor é `app=wbe`.
3. Os pods prontos da aplicação têm `app=web`.

`k describe svc web` exibe os dois primeiros fatos. `k get po --show-labels` exibe o terceiro. Também vale consultar EndpointSlices, obter o seletor com `k get svc web -o wide` e conferir os pods. Uma linha filtrada, uma resposta repetida ou um recurso homônimo de outro namespace não acrescenta fatos. A [ADR-012](ADR-012-terminal-sessions.md) detalha como preservar essa correspondência.

No caso 02, exigir correspondência dos rótulos, ausência de prontidão e falha da probe. Para que a causa possa ser comprovada, o caso inclui o contrato de saúde da aplicação (caminho `/ready`) e permite consultar o caminho configurado na probe (`/readyz`) e o evento HTTP 404. Esses caminhos pertencem à aplicação fictícia do exercício.

### Como saber se o aluno distinguiu as causas

| | Caso 01 | Caso 02 |
|---|---|---|
| Chamado | O cliente não acessa `web`. Os pods estão em execução. | Mesmo enunciado. |
| Evidência decisiva | O seletor diverge dos rótulos de pods prontos. | O seletor corresponde aos rótulos. Os pods não estão prontos e o evento da probe mostra erro no caminho consultado. |
| Dado para confirmar | Comparar os dois valores de `app`. | Comparar o caminho consultado pela probe com o caminho de saúde documentado no caso. |
| Ação | Corrigir o seletor e manter os pods. | Corrigir o caminho da probe e observar a nova verificação. |
| Prova | Os destinos correspondem aos pods prontos e o cliente volta a acessar `web`. | Os pods ficam prontos e o mesmo cliente acessa `web`. |

Os casos usam IDs estáveis. Para a demonstração, variar a ordem e manter as mesmas opções de diagnóstico. Exibir a explicação da lição somente ao final ou quando a pessoa sair para estudar. A simulação é local e o conteúdo dos casos pode ser inspecionado no navegador.

### Limites entre os componentes

- **Cenário.** Dados PT/EN, recursos iniciais, regras de evidência, hipóteses, correções e prova de recuperação. O [contrato do catálogo](../IMPLEMENTATION_PLAN.md#contrato-de-um-caso) vale para cada caso.
- **Investigação.** Uma função pura aplica ações à tentativa. Evidências já vistas permanecem no histórico ao voltar no tempo. A verificação final exige uma nova observação do estado corrigido. Usar o relógio da ADR-004 quando houver eventos temporais.
- **Interface.** O [roteador](../../js/ui.js) deve distinguir incidentes de `#sim/nodefail` antes de carregar a tela apropriada. Ao trocar de idioma, preservar os dados da tentativa. Ao reiniciar, apagar histórico, evidências e dica. Ao sair, cancelar a atividade pendente e manter o progresso da aula.

## Alternativas e consequências

Adaptar o quinto passo com bloqueios afetaria a leitura livre. Estender o quiz da ADR-008 permitiria avaliar a escolha de uma resposta, mas faltaria testar o efeito da correção no sistema. Um laboratório separado preserva ambos e exige uma rota, uma sessão e testes de navegação próprios.

## Critérios para ampliar o catálogo

- Testar a função de investigação com fatos fora de ordem, ajuda, hipótese incorreta, ação ineficaz e tentativa de concluir usando um resultado anterior.
- Percorrer os dois casos em PT e EN, inclusive pelo teclado e em tela pequena. Conferir que a origem da falha não aparece antes da investigação, inclusive nos textos acessíveis.
- Demonstrar que repetir a solução do primeiro caso no segundo não resolve o incidente. Verificar que o aluno consegue explicar qual dado mudou a decisão.
- Assegurar que nenhum caso altera o outro, as lições, o simulador de falha de node ou a fila de revisão.

## Implementação do piloto

O [modelo](../../js/sim/incidents.js) e a [interface](../../js/sim/incident-ui.js) são carregados nas rotas `#sim/incident/01` e `#sim/incident/02`. Na aula de troubleshooting, usar **Caso 01** ou **Caso 02**. O aluno também pode abrir um caso pelo resumo do outro. Cada correção atualiza imediatamente o estado. Os dois exercícios não simulam a passagem do tempo.

Os [testes de navegador](../../tests/e2e/incidents.spec.mjs) cobrem a navegação e a recuperação. A validação com alunos continua pendente.

## Expansão para 16 casos

O [catálogo](../../js/sim/catalog.js) associa linhas de saída a fatos consultáveis por comandos equivalentes. Nos casos 03–16, duas evidências distintas liberam o diagnóstico. Após a correção, uma nova consulta comprova o efeito. Nos casos 13 e 15, também é necessário confirmar que a operação proibida continua bloqueada. O seletor troca a tentativa inteira.

## Investigação guiada nos incidentes 01 e 02

Nos casos 01 e 02, **Pedir dica** oferece uma pista pontual. Só **Chamar professor** ativa o acompanhamento no terminal. As duas opções registram a tentativa como assistida. Chamar o professor preserva a etapa atual.

Use **Dispensar professor** ou pressione Escape com o foco no botão ou dentro do painel. O foco volta ao botão e o comando digitado é preservado. É possível chamar o professor novamente na mesma tentativa. Cada nova tentativa começa com o professor fechado.

O guia usa as evidências que apareceram nas consultas da tentativa. Ele aceita outra ordem de investigação e indica quando uma saída repete informações ou um filtro pode ter ocultado a evidência.

**Preencher comando** preserva uma linha já iniciada. Com a linha vazia, insere uma consulta editável. O aluno executa a consulta, escolhe a hipótese e aplica a correção. Para concluir, precisa coletar evidência atualizada e repetir o acesso.

Para avaliar a aprendizagem, peça ao aluno que resolva o primeiro caso com ajuda e o segundo sem ajuda. Registre qual saída justificou a decisão e como ele confirmou a recuperação. Inverta a ordem dos casos com outro aluno.
