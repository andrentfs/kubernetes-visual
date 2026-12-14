# ADR-036 — Decisões de capacidade e FinOps

**Piloto local · 13/12/2026** · [Autoscaling](ADR-026-autoscaling.md)

## Contexto

Ampliar o teto do HPA, fixar réplicas e substituir uma máquina são decisões diferentes. O aluno precisa prever o impacto financeiro e acompanhar o gasto durante o incidente.

## Decisão

Usar a mesma função de preço na [simulação](../../js/sim/scaling.js) e na previsão. Cada node de 1000m custa US$ 0,10/h e cada um de 2000m custa US$ 0,18/h. Os preços são fictícios. A projeção de réplicas considera a capacidade já solicitada e a próxima solicitação. Calcular a previsão em uma cópia do estado sem avançar o tempo.

Para o relatório, acumular a tarifa das máquinas ativas no intervalo anterior multiplicada por 15/3600. Registrar a maior tarifa observada e o tempo acima de US$ 0,60/h. Permitir uma decisão acima do teto, mostrar o efeito e exigir nova verificação antes de encerrar o pico. A fase final exige HPA ativo, dois pods e um node.

## Consequências e aceite

Testar a diferença entre custo previsto, tarifa corrente e gasto acumulado. Comparar o caminho de 23 pods por US$ 0,58/h com 28 por US$ 0,66/h. Reduzir réplicas deve preservar a tarifa das máquinas ainda ativas. A troca simulada de uma máquina subutilizada reduz a tarifa em US$ 0,08/h. Voltar no tempo restaura o custo. Preços de provedores, faturamento real e aprovação de exceções ficam fora do piloto.

## Prévia 09 · exceção simulada

O teto inicial é US$ 0,40/h. Após investigar, o aluno pode solicitar US$ 0,60/h por 180 segundos simulados para preservar o fluxo de compras. A solicitação é fictícia, tem justificativa predefinida e fica no histórico. O teto vigente e o prazo aparecem junto da decisão.

A tarifa de cada intervalo é comparada ao teto que valia no início dele. A expiração volta a aplicar o teto inicial, preserva a estabilidade técnica e bloqueia o fim do pico se o gasto ainda for alto. O histórico registra atraso mesmo se houver uma nova solicitação. A redução após o pico devolve a exceção assim que a tarifa cabe no orçamento inicial. Encerrar o incidente não apaga um prazo perdido.
