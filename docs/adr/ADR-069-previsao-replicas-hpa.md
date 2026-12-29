# ADR-069 · Previsão de réplicas antes do teto do HPA

29/12/2026 · Decisão aceita

## Pergunta

Como ajudar o aluno a explicar por que o mesmo request de 500 mCPU produz resultados diferentes nos [perfis da ADR-068](ADR-068-perfis-hpa.md), sem interferir no diagnóstico?

## Debate

O GPT-6.3 Astra propôs uma previsão opcional após a recuperação. O Claude Opus 5.6 apontou que perguntar se o serviço “aguenta” a carga confunde disponibilidade com utilização de CPU. Sugeriu pedir o número de réplicas antes do teto e alertou que o limite escolhido pelo aluno poderia ser menor que o novo request.

O Gemini 4 Neon recomendou simular o pico em uma sessão separada. Só calcular o teto não verifica se os Pods ficam prontos. Sugeriu aguardar o resumo para evitar pistas nos próximos alertas. O Astra manteve o desafio no resultado de cada caso porque a causa já foi revelada e os demais perfis têm demandas diferentes. A fórmula aprendida pode ajudar no caso seguinte, o que é desejável neste treino sem efeito no histórico adaptativo. O GPT-6.2 Sol implementou a interface bilíngue. O Astra integrou o motor e os testes.

## Decisão

Depois de recuperar um incidente variável, o aluno pode abrir **Prever réplicas no pico** ou seguir adiante. O formulário pede uma estimativa inteira positiva. Só após o envio o [motor](../../js/lab/capacity.js) inicia uma sessão com o mesmo perfil, requests de 500 mCPU e 256 MiB e limites de 1 CPU e 512 MiB. A [interface](../../js/lab/ui.js) mostra o cálculo, o teto, as réplicas prontas e a utilização. Alterar a previsão não altera o incidente, a nota ou o [histórico](ADR-067-reforco-adaptativo-hpa.md).

Cada réplica contribui com 300 mCPU na meta de 60%. Dividimos a demanda por 300 e arredondamos para cima. Estes são os valores esperados para o cenário de referência.

| Perfil | Demanda em mCPU | Necessárias antes do teto | Teto | Prontas | CPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 900 | 3 | 5 | 3 | 60% |
| B | 1500 | 5 | 4 | 4 | 75% |
| C | 1800 | 6 | 5 | 5 | 72% |

Em B e C, todas as réplicas permitidas podem estar prontas e a CPU ainda fica acima da meta. Essa leitura por si só não demonstra indisponibilidade.

## Alternativas e limites

Repetir o incidente revelaria uma causa conhecida. Uma pergunta binária permitiria acertar sem calcular. Reutilizar os limites da recuperação, como no [experimento da ADR-059](ADR-059-comparacao-pico.md), poderia invalidar o request de referência ou introduzir falta de memória. O cenário padronizado permite comparar os três perfis, mas não reproduz alterações do aluno. Quem já usou 500 mCPU pode reconhecer a resposta.

Os [testes unitários](../../tests/unit/lab.test.mjs) comparam os três perfis e verificam a preservação da tentativa. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem teclado, entrada inválida, acerto, erro e avanço sem previsão em PT e EN a 360 px. O GitHub Actions registra os resultados por revisão. O efeito sobre a aprendizagem ainda exige observação com alunos.
