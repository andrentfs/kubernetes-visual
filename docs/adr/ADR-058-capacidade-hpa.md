# ADR-058 — Capacidade e HPA no terminal

**Aceita e implementada em 27/12/2026**

## Pergunta e debate

Como ensinar a distinguir um HPA sem métrica de CPU de um HPA que pede réplicas que o nó não consegue acomodar?

O GPT-6.3 Astra propôs isolar a demanda simulada em um exercício opcional e manter o comportamento dos plantões existentes. O Claude Opus 5.6 sugeriu começar com escala manual, pedir uma previsão antes do pico e aceitar diferentes soluções pelo resultado. Também apontou o risco de premiar quem reduz as reservas até os Pods caberem, mesmo sem capacidade para atender a carga. A tentativa de consultar o Gemini não produziu parecer por falta de cota. O GPT-6.2 Sol implementou o cenário e a interface. O Astra integrou o cálculo ao simulador e verificou os critérios.

## Decisão

Reutilizamos o avanço manual da [ADR-057](ADR-057-plantao-dinamico.md). Em **Praticar → Capacidade e HPA no terminal**, a demanda de checkout passa de 300 para 1.200 mCPU e volta a 300. O aluno pode ajustar os recursos antes do pico ou observar primeiro a falha. A previsão é opcional e o relatório permite compará-la com o pico.

Sem request de CPU, a utilização aparece como `<unknown>`. Quando há request, o [controlador](../../js/lab/cluster.js) divide a demanda total por 60% do request por réplica, arredonda para cima e aplica os limites de duas a seis réplicas. Só o [exercício](../../js/lab/capacity.js) fornece essa demanda. O agendador decide separadamente quais Pods cabem no nó.

Para avançar no pico, mais de duas réplicas devem estar prontas, sem Pods pendentes, com o HPA original e capacidade para atender à demanda dentro da meta. Exigimos requests e limits coerentes e reserva de pelo menos 192 MiB por Pod, o consumo simulado. No retorno, o serviço precisa voltar a duas réplicas prontas. Avaliamos o estado, sem exigir um comando específico.

## Alternativas e limites

- Descartamos exigir escala manual antes do HPA. Isso acrescentaria uma etapa que o controlador poderia desfazer e dificultaria identificar a causa da falha.
- Mantivemos o checkout em um único nó. Adicionar nós resolveria a falta de espaço sem exigir que o aluno investigasse a reserva de 3 GiB por Pod.
- O exercício fica fora dos 121 pares e do histórico adaptativo. Cada repetição começa do zero.
- A demanda é conhecida imediatamente. Não simulamos coleta periódica de métricas, estabilização, latência nem custos. O resultado não estima o tempo de resposta de um cluster real.

## Evidências

Nos [testes unitários](../../tests/unit/lab.test.mjs), 500 mCPU por réplica no pico resultaram em quatro réplicas desejadas. Com reserva de 3 GiB, duas ficaram em `Pending` por falta de memória. Com 256 MiB, as quatro ficaram prontas a 60% e, após a queda da carga, duas ficaram prontas a 30%. Também foram aceitos dimensionamentos de três, cinco e seis réplicas. A reserva de 100 mCPU não sustentou a carga mesmo com seis réplicas.

Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobriram diagnóstico e repetição em português e ajuste preventivo em inglês a 360 px. Ainda não medimos o efeito do exercício na aprendizagem.
