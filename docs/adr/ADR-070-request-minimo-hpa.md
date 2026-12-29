# ADR-070 · Request mínimo de CPU no teto do HPA

29/12/2026 · Decisão aceita

## Pergunta

Depois de [prever as réplicas necessárias para um request fixo](ADR-069-previsao-replicas-hpa.md), como descobrir o menor request inteiro por Pod que mantém a utilização em até 60% com o teto de réplicas do perfil?

## Debate

O GPT-6.3 Astra propôs inverter a conta e comparar duas simulações isoladas, uma no mínimo e outra com 1 mCPU a menos. O Claude Opus 5.6 observou que ambas exibiriam 60% no painel. Sugeriu comparar as réplicas necessárias antes de aplicar o teto e distinguir o limite matemático de uma recomendação para produção.

O Gemini 4 Neon conferiu os três perfis por cálculo e apontou que a leitura arredondada não serve para decidir se a demanda cabe na meta. Recomendou comparar os produtos sem arredondar a porcentagem. O Astra adotou a comparação no motor e escreveu os testes. O GPT-6.2 Sol implementou o formulário e os resultados em português e inglês.

## Decisão

Na [rodada variável](ADR-068-perfis-hpa.md), uma previsão válida de réplicas libera a pergunta opcional sobre CPU. O aluno pode avançar sem responder. O cálculo usa a demanda do perfil multiplicada por 100, dividida pelo produto do teto pela meta em porcentagem. Arredondamos para cima em mCPU inteiros.

O [motor](../../js/lab/capacity.js) recria o pico em duas sessões independentes com request de memória de 256 MiB e limites de 1 CPU e 512 MiB por Pod. A [interface](../../js/lab/ui.js) mostra as réplicas necessárias antes do teto, as prontas e a utilização teórica com uma casa decimal. Editar a previsão anterior limpa a comparação. A nota, o histórico e o cluster do aluno permanecem intactos.

Valores esperados pela fórmula, com 60,0% no mínimo para os três perfis.

| Perfil | Teto | Mínimo por Pod | Teste abaixo | CPU abaixo do mínimo | Réplicas necessárias no mínimo → abaixo |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 5 | 300 mCPU | 299 mCPU | 60,2% | 5 → 6 |
| B | 4 | 625 mCPU | 624 mCPU | 60,1% | 4 → 5 |
| C | 5 | 600 mCPU | 599 mCPU | 60,1% | 5 → 6 |

Por exemplo, no perfil B, quatro Pods com 624 mCPU cobrem 1.497,6 mCPU na meta. A demanda é de 1.500 mCPU. O painel arredonda para 60%, mas o simulador calcula cinco réplicas antes de limitar o resultado a quatro.

## Alternativas e limites

Elevar o teto repetiria a pergunta sobre a quantidade de réplicas da ADR-069. Alterar o arredondamento do painel afetaria outros exercícios. Mantivemos a leitura original e acrescentamos a comparação local.

O simulador aplica a meta sem tolerância. Aumentar o request altera a reserva e o denominador da utilização, sem reduzir a demanda. O exercício não determina o dimensionamento de um serviço real. Nos perfis B e C, o incidente de memória já começa com o request mínimo, o que pode facilitar a resposta.

Os [testes do motor](../../tests/unit/lab.test.mjs) cobrem os seis picos, o arredondamento e o isolamento. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem PT/EN, teclado, valores inválidos, as três respostas possíveis e a limpeza ao editar a previsão. A execução de cada revisão fica registrada no GitHub Actions. O efeito pedagógico ainda requer observação com alunos.
