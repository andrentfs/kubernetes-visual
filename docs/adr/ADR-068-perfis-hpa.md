# ADR-068 · Perfis variados para diagnóstico do HPA

29/12/2026 · Decisão aceita

## Pergunta

Como incentivar o aluno a consultar demanda, memória e teto de réplicas quando ele já conhece a correção de 500 mCPU do [treino clássico](ADR-064-diagnostico-hpa.md)?

## Debate e decisão

O GPT-6.3 Astra propôs uma rodada opcional com parâmetros conhecidos e verificáveis. O Gemini 4 Neon alertou que associar um perfil a cada causa revelaria a resposta, que valores arbitrários poderiam produzir dois bloqueios simultâneos e que misturar rodadas prejudicaria o [reforço adaptativo](ADR-067-reforco-adaptativo-hpa.md). O GPT-6.2 Sol implementou o motor e a interface em duas frentes. O Astra integrou as mudanças e escreveu os testes.

Cada rodada usa uma vez cada perfil e cada causa, em ordens sorteadas separadamente. A tela informa as condições do cluster. Cabe ao aluno investigar a ausência de request de CPU, os Pods pendentes por memória ou a CPU acima do alvo no teto de réplicas.

| Perfil | Demanda (mCPU) | Máximo de réplicas | Memória de node-1 (GiB) |
| --- | ---: | ---: | ---: |
| A | 900 | 5 | 5 |
| B | 1500 | 4 | 7 |
| C | 1800 | 5 | 10 |

No perfil B, quatro réplicas com request de 500 mCPU cobrem apenas 1200 mCPU ao alvo de 60%. Com 625 mCPU cobrem 1500. O motor avalia o estado recuperado e aceita outras soluções válidas. Consideramos exigir que o incidente de memória sempre ficasse abaixo do teto. Em B e C, o número desejado chega ao teto, mas a memória impede o agendamento. Reduzir apenas a reserva de memória já resolve esses casos. No incidente de teto, todas as réplicas estão prontas.

Recomeçar mantém perfil e primeira hipótese, com as [leituras por tentativa](ADR-066-evidencias-hipotese-hpa.md). Repetir a rodada sorteia novamente. O histórico adaptativo continua recebendo apenas rodadas clássicas. Descartamos a substituição do treino original para preservar a comparação entre rodadas e a geração livre de parâmetros pelo risco de incidentes insolúveis.

## Evidências e limites

Os [testes do motor](../../tests/unit/lab.test.mjs) cobrem as nove combinações, reinício e o contraexemplo de 500 mCPU. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam o terminal, o resumo e o histórico em português e inglês a 360 px. Os resultados por revisão ficam no GitHub Actions.

São três perfis finitos. Uma nova rodada pode repetir o sorteio anterior, e ainda é possível memorizar soluções. O efeito sobre aprendizagem exige observação com alunos.
