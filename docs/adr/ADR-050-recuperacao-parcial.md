# ADR-050 — Quando o HTTP volta antes da recuperação

27/12/2026 · Implementada localmente · [Índice de decisões](README.md)

## Pergunta

Como explicar por que um alerta continua aberto quando as duas sondas HTTP respondem? A [ADR-048](ADR-048-debates-laboratorio.md) deixou essa questão pedagógica aberta. A [ADR-049](ADR-049-observabilidade-plantao.md) mostrou as métricas e as mudanças observadas.

## Debate e decisão

- GPT-6.3 Astra propôs explicar a diferença na verificação e guardar a primeira ocorrência por alerta no relatório.
- Claude Opus 5.6 observou que o aviso poderia parecer uma aprovação ou entregar a solução. Recomendou mostrar os fatos e o risco de perder a única réplica disponível. Descartamos um quiz obrigatório porque interromperia a investigação.
- Gemini 4 Neon apontou que três réplicas também excedem a meta e que dois endpoints não garantem a configuração esperada. Recomendou compartilhar os critérios entre o aviso e o relatório para evitar divergências.

O [motor](../../js/lab/oncall.js) usa a avaliação já existente. Se as duas sondas respondem e algum serviço está fora da meta, a verificação registra o instante e as leituras da primeira ocorrência na etapa. O [painel](../../js/lab/ui.js) usa os valores atuais para explicar a tentativa e remove a mensagem quando a leitura muda. O relatório usa a primeira leitura parcial mesmo após a recuperação. O diagnóstico, a nota e os 80 eventos do histórico mantêm as regras anteriores.

## Divisão de trabalho

Astra conduziu o debate, definiu os critérios, revisou a integração e escreveu testes. Opus e Gemini recomendaram delimitar a implementação com critérios de aceitação e casos de borda. GPT-6.2 Sol implementou o motor e a interface. A proposta é reservar debates com vários modelos para escolhas relevantes e evitar esse custo em ajustes simples. Esta experiência não mediu consumo comparativo, tempo economizado ou taxa de retrabalho.

## Evidências e limites

O [teste unitário](../../tests/unit/lab.test.mjs) percorre as duas etapas com uma, três e duas réplicas. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) cobrem a nota integral após recuperação, a repetição e uma imagem diferente da exigida com duas réplicas em tela de 360 px. As sondas são simuladas. Um estado transitório sem verificação não gera essa anotação. Ainda falta observar se os alunos conseguem explicar o risco sem ajuda.
