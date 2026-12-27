# ADR-053 — Treino adaptativo no plantão SRE

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta

Como escolher o próximo par de incidentes usando o [histórico da ADR-052](ADR-052-historico-plantao.md), aumentar o desafio e explicar a escolha sem antecipar o diagnóstico?

## Debate

- GPT-6.3 Astra propôs oferecer um segundo botão, preservar o sorteio normal e usar regras locais sobre os nove pares da [ADR-048](ADR-048-debates-laboratorio.md).
- Claude Opus 5.6 sugeriu começar com causas iguais, passar a causas diferentes após acertos e separar as métricas. Propôs ainda um sorteio normal após dois treinos e usar apenas resultados normais para decidir o reforço.
- Gemini 4 Neon apontou o risco de memorizar pares e de alternar recomendações com poucas observações. Sugeriu exigir dois acertos seguidos para confirmar melhora, reduzir o peso de observações antigas e variar o contexto.

## Decisão

O [motor](../../js/lab/oncall.js) analisa até 20 plantões completos no navegador. Para cada causa, usa o primeiro diagnóstico da primeira ocorrência naquele plantão. A ordem de prioridade é a seguinte.

1. **Reforço** quando houver pelo menos dois erros nos últimos três plantões com a causa, conforme a ADR-052.
2. **Revisão** quando uma janela anterior de três já indicou reforço, os dois diagnósticos mais recentes nessa causa foram corretos e ela não apareceu nos últimos dois plantões.
3. **Exploração** da causa menos praticada. Sem histórico, a escolha inicial é aleatória.

Entre candidatas, vence a que está há mais tempo sem aparecer. Empates restantes são sorteados. O treino começa preferindo o mesmo tipo de falha nos dois serviços. Após dois acertos consecutivos nessa causa, usa um par misto. Também usa um par misto para evitar repetir o último cenário. Repetir explicitamente conserva o plano. Novo plantão recalcula a escolha.

A [interface](../../js/lab/ui.js) oculta o código do cenário durante o treino. O relatório indica o motivo geral. A explicação específica aparece na análise do incidente correspondente após responder ou pular o [post-mortem](ADR-051-post-mortem-plantao.md). Nenhuma chamada a modelos é necessária durante o exercício.

## Alternativas e limites

Comparamos apenas resultados do mesmo cenário, prazo e tipo de treino. O campo opcional `adaptive: true` identifica os novos registros. Registros anteriores seguem como normais. Ambos alimentam o total de acertos e a seleção, para que quem só usa treino adaptativo também receba recomendações atualizadas. Descartamos a troca obrigatória para o modo normal e a ponderação por idade para preservar a escolha do aluno e uma regra verificável na lista local.

A janela móvel pode retirar uma sugestão antes de dois acertos seguidos. Exigimos os dois para a revisão espaçada e a progressão por desempenho. O intervalo é contado em plantões, sem prazo em dias. A seleção pode favorecer a memorização e não comprova domínio. Não medimos dificuldade relativa dos pares, ganho de aprendizagem ou economia de tokens.

## Evidências

GPT-6.2 Sol implementou a seleção e a interface. Astra integrou, revisou e escreveu os [testes unitários](../../tests/unit/lab.test.mjs) de prioridade, desempate, espaçamento, progressão e compatibilidade e os [testes de navegador](../../tests/e2e/lab.spec.mjs) de repetição, nova escolha e uso em inglês sem histórico.
