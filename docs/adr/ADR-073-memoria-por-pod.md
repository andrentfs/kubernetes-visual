# ADR-073 · Quanto cabe por Pod no pico?

29/12/2026 · Decisão aceita

## Pergunta

Quando a [comparação de memória](ADR-072-memoria-agendamento-hpa.md) mostra Pods em Pending, qual é o maior request inteiro em MiB por Pod que permite agendar todas as réplicas desejadas no node-1?

## Debate

O GPT-6.3 Astra propôs comparar o limite calculado com um segundo pico a 1 MiB acima dele. O Claude Opus 5.6 recomendou mostrar a conta e os resultados numa seção fechada do cartão afetado. Alertou que o maior valor que cabe deixa pouca ou nenhuma folga e pode ser confundido com uma recomendação de produção.

O Gemini 4 Neon apontou que dividir toda a memória alocável pelo número de réplicas ignora o CoreDNS. Sugeriu contar apenas os Pods ativos já atribuídos ao nó e preservar o limite de memória do plano nas duas tentativas. O Astra extraiu a soma usada pelo [agendador](../../js/lab/cluster.js), integrou as simulações e escreveu os testes. O GPT-6.2 Sol implementou a [interface](../../js/lab/ui.js) bilíngue.

## Decisão

O [motor](../../js/lab/capacity.js) mede as reservas do nó antes de criar o checkout. Subtrai essa soma da memória alocável, divide pelo número de réplicas desejadas e arredonda para baixo. O valor de 70 MiB vem do CoreDNS na sessão atual. O cálculo usa os requests do cluster e independe desse valor específico.

Nos planos pendentes, duas sessões isoladas variam somente o request de memória. O limite permanece em 1536 MiB. Mantemos a demanda, o teto, o request de CPU e a meta original. A seção **Quanto cabe por Pod?** compara os resultados sem mudar o plano inicial, a nota ou o histórico.

| Plano | Memória para checkout | Máximo por Pod | Prontas no máximo | Prontas com mais 1 MiB por Pod |
| --- | ---: | ---: | ---: | ---: |
| A · teto original | 5120 − 70 = 5050 MiB | 1010 MiB | 5/5 | 4/5 |
| B · referência de 500 mCPU | 7168 − 70 = 7098 MiB | 1419 MiB | 5/5 | 4/5 |

A tabela registra os valores esperados. No máximo, sobram 0 MiB em A e 3 MiB em B. Aumentar o request de cada um dos cinco Pods em 1 MiB exige mais 5 MiB no total.

## Alternativas e limites

Mostrar apenas a fórmula não confirmaria o resultado do agendador. Um novo formulário de previsão acrescentaria uma etapa ao resumo. Optamos por uma consulta opcional nos cartões afetados. O exercício considera Pods idênticos, um nó e falta de memória como único bloqueio. A capacidade de agendamento não determina o request adequado para uma carga real.

Os [testes do motor](../../tests/unit/lab.test.mjs) confrontam os valores esperados com os quatro picos e verificam os casos sem pendências. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem teclado, PT/EN, largura de 360 px e retorno a 256 MiB. O GitHub Actions registra o resultado por revisão. O efeito sobre a aprendizagem ainda requer observação com alunos.
