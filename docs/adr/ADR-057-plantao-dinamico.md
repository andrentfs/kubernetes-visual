# ADR-057 — Plantão dinâmico em rodadas

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta e debate

Como simular degradação ao longo de um plantão sem penalizar quem investiga com calma? Como distinguir o efeito de uma intervenção de uma mudança no ambiente?

- GPT-6.3 Astra propôs uma simulação opcional, com mudanças de carga e conectividade reproduzíveis, integrada à [central de operações](ADR-055-central-operacoes-sre.md) e à [revisão guiada](ADR-056-revisao-guiada.md).
- Claude Opus 5.6 objetou que o tempo real premiaria a velocidade de digitação. Sugeriu avanço manual, intervenções preventivas, a mesma nota de seis pontos e um conjunto inicial pequeno para evitar combinações incompatíveis.
- Gemini 4 Neon foi consultado, mas o provedor recusou a execução por limite de cota. Não houve parecer desse modelo.

## Decisão

Adotamos um cenário independente com duas rodadas por alerta. O botão **Avançar rodada** é a única forma de mudar a carga ou a exceção de rede. Comandos alteram o cluster imediatamente e o aluno pode intervir antes da primeira rodada. O cronômetro opcional não interfere na simulação. A verificação só registra o diagnóstico a partir da segunda rodada do alerta.

### Primeiro alerta

O checkout começa com dois Pods e limite de 10 MiB por contêiner. O perfil definido para o exercício distribui a demanda de forma desigual.

| Rodada | Tráfego simulado | Demanda por Pod | Pods prontos sem intervenção |
|---|---|---|---|
| Inicial | 40 req/s | 8 e 6 MiB | 2 |
| 1 | 80 req/s | 14 e 10 MiB | 1 |
| 2 | 120 req/s | 24 e 18 MiB | 0 |

As duas sondas respondem no início. A demanda acima do limite gera OOMKilled no [cluster simulado](../../js/lab/cluster.js). Um ajuste antecipado pode manter os dois Pods prontos. Um limite que suporte apenas a primeira rodada pode produzir nova degradação no pico.

### Segundo alerta

A carga permanece no pico. Uma NetworkPolicy bloqueia a entrada em payments. Na primeira rodada, uma política temporária permite o acesso de checkout pela porta TCP 80. Na segunda, a exceção expira. A correção deve funcionar sem depender dessa janela de acesso. Uma intervenção no serviço vizinho ainda pode custar o ponto de preservação.

As rodadas aparecem como eventos próprios, com tráfego, demanda de memória e leituras HTTP. O relatório permite rever a sequência e comparar com a leitura anterior. A avaliação mantém os seis pontos da [ADR-048](ADR-048-debates-laboratorio.md). O cenário tem uma dificuldade diferente e por isso fica fora do [histórico de desempenho](ADR-052-historico-plantao.md) e do [treino adaptativo](ADR-053-treino-adaptativo.md). Repetir reinicia a sequência. O sorteio dos [121 pares](ADR-054-incidentes-plantao.md) permanece independente.

## Alternativas e limites

Descartamos progressão por relógio e por número de comandos. Ambas poderiam transformar uma pausa ou consulta de diagnóstico em agravamento. Não aplicamos a mesma carga a todos os pares porque cada combinação precisa de critérios de recuperação verificáveis. As taxas são entradas do exercício, sem geração real de requisições. A intermitência é uma janela de permissão controlada. O simulador não estima latência nem perda aleatória de pacotes. A calibração com alunos permanece em aberto.

## Implementação e evidências

Duas instâncias de GPT-6.2 Sol implementaram o [motor](../../js/lab/oncall.js) e a [interface](../../js/lab/ui.js). Astra integrou o consumo por Pod, revisou a pontuação e escreveu os testes.

Os [testes unitários](../../tests/unit/lab.test.mjs) verificam progressão, OOMKilled, correção antecipada, estabilidade após a última rodada e impacto colateral. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem o relógio, as duas intervenções, a revisão, a repetição, a preservação do histórico e o modo investigação em inglês a 360 px.
