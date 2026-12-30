# ADR-072 · Memória e agendamento no pico do HPA

29/12/2026 · Decisão aceita

## Pergunta

Se os dois planos da [ADR-071](ADR-071-reservas-pico-hpa.md) pedem a mesma CPU total para as réplicas desejadas, o que acontece quando cada Pod pede mais memória?

## Debate

O GPT-6.3 Astra propôs variar a reserva de memória por perfil. O Claude Opus 5.6 observou que mudar o request e o perfil ao mesmo tempo dificultaria identificar a causa. Propôs aplicar 1536 MiB aos três perfis e manter 256 MiB como ponto de partida. Também alertou que uma reserva menor poderia parecer economia quando faltam Pods prontos.

O Gemini 4 Neon comparou quatro valores por cálculo e apontou que o CoreDNS também pede 70 MiB no node-1. Com 1280 MiB no perfil A, quatro Pods ocupariam sozinhos os 5120 MiB alocáveis. Com 1792 MiB, ambos os planos de A e B teriam pendências. Escolhemos 1536 MiB para isolar a diferença entre os planos em A e B, preservando C como exemplo em que todos os Pods cabem.

O Astra integrou o motor e os testes. O GPT-6.2 Sol implementou o controle de memória e a apresentação dos resultados em português e inglês.

## Decisão

No resumo da rodada variável, o aluno abre **Comparar reservas no pico** e escolhe 256 ou 1536 MiB por Pod. A [interface](../../js/lab/ui.js) atualiza os seis cenários, mantendo o foco no seletor. Os resultados aparecem sem alterar a pontuação, o histórico ou os exercícios de [previsão de réplicas](ADR-069-previsao-replicas-hpa.md) e [request mínimo de CPU](ADR-070-request-minimo-hpa.md).

O [motor](../../js/lab/capacity.js) recria sessões isoladas e consulta o estado produzido pelo agendador. Para cada plano, a demanda e os parâmetros de CPU permanecem fixos. O limite de memória acompanha o aumento do request, passando de 512 para 1536 MiB. O consumo simulado continua em 192 MiB por Pod. O agendador considera os requests dos Pods do nó, inclusive os de outros serviços.

Com 256 MiB, todas as réplicas desejadas ficam prontas. A tabela mostra os resultados esperados com 1536 MiB, em réplicas prontas sobre desejadas.

| Perfil | Memória alocável no node-1 | Teto original | Referência de 500 mCPU | Pods em Pending |
| --- | ---: | ---: | ---: | --- |
| A | 5 GiB | 3/5 | 3/3 | 2 no teto original |
| B | 7 GiB | 4/4 | 4/5 | 1 na referência |
| C | 10 GiB | 5/5 | 6/6 | Nenhum |

No plano com teto original de A, cinco réplicas pedem 7680 MiB. As três prontas reservam 4608 MiB. As duas restantes aguardam agendamento. Por isso, quando há Pods pendentes, o painel separa os totais desejados das reservas das réplicas prontas e omite a diferença de memória entre os planos.

## Alternativas, limites e evidências

Um campo livre permitiria explorar mais limites, mas exigiria tratar combinações adicionais de requests, limits e disponibilidade inicial. Os dois valores permitem observar um bloqueio em cada estratégia e um perfil em que ambas continuam viáveis. O exercício usa um único nó por sessão e não mede custo ou desempenho de produção.

Os [testes do motor](../../tests/unit/lab.test.mjs) cobrem pedidos e reservas, valores inválidos e retorno ao padrão. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam o teclado, a reabertura do painel e a visualização em português e inglês a 360 px. O GitHub Actions registra os resultados por revisão. O efeito sobre a aprendizagem requer observação com alunos.
