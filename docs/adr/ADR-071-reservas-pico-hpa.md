# ADR-071 · Comparação de reservas no pico do HPA

29/12/2026 · Decisão aceita

## Pergunta

Para a mesma demanda, como mudam as reservas totais de CPU e memória quando mantemos o teto de réplicas ou mantemos o request de 500 mCPU por Pod?

## Debate

O GPT-6.3 Astra propôs reunir a [previsão de réplicas](ADR-069-previsao-replicas-hpa.md) e o [request mínimo](ADR-070-request-minimo-hpa.md) no resumo da [rodada variável](ADR-068-perfis-hpa.md). O Claude Opus 5.6 observou que a comparação revela as respostas e sugeriu uma seção fechada com aviso. Também destacou que a diferença de memória muda de direção no perfil A.

O Gemini 4 Neon apontou que aceitar um teto arbitrário na função pública de início permitiria mudar as condições do exercício. Recomendou usar uma função privada e verificar o teto efetivo de cada simulação. O Astra implementou o motor, a integração e os testes. O GPT-6.2 Sol desenvolveu a interface em português e inglês.

## Decisão

A seção **Comparar reservas no pico** aparece no resumo variável, inclusive para quem pulou as previsões. Na primeira abertura, o [motor](../../js/lab/capacity.js) simula dois planos por perfil em sessões novas, com alvo de CPU de 60%, request de 256 MiB e limites de 1 CPU e 512 MiB por Pod.

1. Manter o teto original e usar o menor request inteiro de CPU que permite atingir a meta.
2. Manter 500 mCPU por Pod e elevar o teto apenas quando a demanda exigir mais réplicas.

O motor multiplica a quantidade de Pods prontos pelos respectivos requests. A [interface](../../js/lab/ui.js) mostra a conta e a diferença de memória entre os planos. Os valores abaixo são os resultados esperados pelas fórmulas.

| Perfil | Teto original e request mínimo | Referência de 500 mCPU | CPU total em ambos | Memória total, original → referência |
| --- | --- | --- | ---: | ---: |
| A | 5 × 300 mCPU | 3 Pods, teto 5 | 1500 mCPU | 1280 → 768 MiB |
| B | 4 × 625 mCPU | 5 Pods, teto 4 → 5 | 2500 mCPU | 1024 → 1280 MiB |
| C | 5 × 600 mCPU | 6 Pods, teto 5 → 6 | 3000 mCPU | 1280 → 1536 MiB |

No perfil A, o teto de cinco permite que apenas três Pods atendam ao pico. A reserva cai 512 MiB. Nos outros perfis, a referência exige um Pod adicional e mais 256 MiB.

## Alternativas, limites e evidências

Descartamos apresentar os resultados a cada incidente para evitar pistas nas previsões seguintes. Uma frase com o total de um único perfil esconderia a inversão em A. A comparação é opcional e não altera nota, histórico ou recursos do aluno.

A igualdade da CPU total depende das divisões exatas nesses perfis. As reservas não medem consumo ou custo. Todos os Pods ficam no mesmo nó, portanto ter mais réplicas não protege contra a perda desse nó.

Os [testes do motor](../../tests/unit/lab.test.mjs) verificam os seis picos, os tetos, as reservas e o isolamento. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem a abertura por teclado, os cálculos nos dois idiomas, a largura de 360 px e a ausência do painel nas demais rodadas. Os resultados por revisão ficam no GitHub Actions. A compreensão pelos alunos ainda precisa ser avaliada.
