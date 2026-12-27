# ADR-051 — Post-mortem interativo do plantão

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta

Como ajudar o aluno a reconstruir o incidente, distinguir o impacto da causa e escolher uma medida preventiva sem mudar a avaliação da [ADR-048](ADR-048-debates-laboratorio.md)?

## Debate

- GPT-6.3 Astra propôs uma revisão opcional por alerta com escolhas de causa, impacto e prevenção. O aluno pode comparar sua interpretação com o que o simulador observou.
- Claude Opus 5.6 apontou que mostrar a resposta antes da revisão tornaria o exercício uma cópia. Propôs perguntar causa e evidência e apresentar impacto e prevenção na explicação. Também distinguiu a falha técnica de uma causa organizacional que o simulador não conhece.
- Gemini 4 Neon alertou que a janela de 80 eventos da [ADR-049](ADR-049-observabilidade-plantao.md) pode perder intervenções, e que uma falha pode produzir vários sintomas. Recomendou agrupar por incidente, preservar os marcos e sinalizar o corte do histórico.

## Decisão

Cada etapa iniciada corresponde a uma falha injetada. O segundo incidente só começa após a recuperação verificada do primeiro. Por isso, mantemos uma revisão por etapa e agrupamos as duas sondas nela. Se checkout não tem Pods, a segunda sonda fica sem origem. Isso não demonstra uma falha em payments.

O relatório reconstrói os marcos com o início do alerta, a primeira verificação parcial quando existir e o desfecho. A [ADR-050](ADR-050-recuperacao-parcial.md) define o que conta como verificação parcial. Um plantão encerrado cedo mostra apenas os incidentes iniciados. O histórico recente complementa a reconstrução e pode omitir regressões anteriores.

Mantivemos três escolhas para que o aluno pratique também a prevenção. A comparação usa a falha técnica injetada e as sondas iniciais, mesmo após o reparo. A explicação e a hipótese original aparecem ao responder ou pular. Ordenar comandos manualmente exigiria um histórico completo. Descartamos a correção automática de texto livre porque não há critérios confiáveis para avaliar todas as respostas possíveis.

## Evidências e limites

GPT-6.2 Sol implementou o [motor](../../js/lab/oncall.js) e a [interface](../../js/lab/ui.js). Astra integrou e revisou as mudanças. Os [testes unitários](../../tests/unit/lab.test.mjs) cobrem os nove pares, cada escolha incorreta isoladamente e o descarte dos eventos antigos. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam o relatório, o teclado, a opção de pular e a repetição.

A revisão não acrescenta pontos nem persiste respostas. Cada prevenção corresponde à alternativa mais direta entre as oferecidas. Não inferimos impacto financeiro, causa organizacional ou duração real da indisponibilidade. A eficácia pedagógica e a economia de tokens ainda não foram medidas.
