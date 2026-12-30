# ADR-074 · E se o node-1 fosse maior?

29/12/2026 · Decisão aceita

## Pergunta

Nos dois planos com Pods pendentes da [ADR-072](ADR-072-memoria-agendamento-hpa.md), quanta memória alocável adicional permitiria agendar o próximo Pod e todas as réplicas, mantendo os requests originais?

## Debate

O GPT-6.3 Astra propôs complementar a [redução do request por Pod](ADR-073-memoria-por-pod.md) com a simulação do mesmo nó recriado com mais memória. O Claude Opus 5.6 sugeriu descontar a folga uma única vez e comparar cada aumento mínimo com 1 MiB a menos. Alertou que o HPA ajusta réplicas e que o leitor poderia atribuir a ele o redimensionamento do nó.

O Gemini 4 Neon recomendou medir as reservas de outros Pods na sessão, restringir o aumento às simulações privadas e mostrar apenas um resultado quando resta um Pod. O GPT-6.2 Sol implementou o painel bilíngue. O Astra integrou o motor e escreveu os testes.

## Decisão

Na comparação de 1536 MiB por Pod, cada cartão pendente oferece **E se o node-1 fosse maior?**. A [interface](../../js/lab/ui.js) só inicia as simulações na primeira abertura. O [motor](../../js/lab/capacity.js) preserva a demanda, o teto, os requests e os limits. Cada teste começa em uma sessão independente.

A folga para agendamento é a memória alocável menos as reservas dos outros Pods e das réplicas prontas do checkout. Para cada objetivo, multiplicamos o número de Pods adicionais pelo request e descontamos essa folga. Os aumentos são relativos ao nó original.

| Plano | Folga inicial | Objetivo | Aumento mínimo | Alocável final | Prontas | Com 1 MiB a menos |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| A · teto original | 442 MiB | Próximo Pod | 1094 MiB | 6214 MiB | 4/5 | 3/5 |
| A · teto original | 442 MiB | Todos | 2630 MiB | 7750 MiB | 5/5 | 4/5 |
| B · referência | 954 MiB | Próximo e todos | 582 MiB | 7750 MiB | 5/5 | 4/5 |

A tabela apresenta os resultados esperados. Em A, o primeiro aumento esgota a folga. A última réplica precisa de mais 1536 MiB.

## Alternativas, limites e evidências

Um controle contínuo acrescentaria passos para encontrar os limites. Adicionar outro nó exigiria rever o seletor do checkout e considerar a distribuição dos Pods. A folga de nós diferentes não pode ser somada para agendar um único Pod.

O modelo iguala capacidade e memória alocável. Os mínimos deixam o nó sem margem. Cada Pod em execução usa 192 MiB simulados, portanto também vale revisar o request. O exercício não recomenda uma configuração de produção.

Os [testes unitários](../../tests/unit/lab.test.mjs) verificam os seis picos, as condições preservadas e o isolamento. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem teclado, PT/EN, largura de 360 px e retorno a 256 MiB. O GitHub Actions registra os resultados por revisão. O efeito pedagógico ainda exige observação com alunos.
