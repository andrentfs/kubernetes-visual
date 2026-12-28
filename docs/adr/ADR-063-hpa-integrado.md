# ADR-063 — Estabilização e velocidade na mesma decisão do HPA

**Aceita e implementada em 27/12/2026**

## Pergunta e debate

Quando a carga cai e o HPA mantém réplicas, como identificar se a causa é a estabilização, a velocidade permitida ou o bloqueio da descida?

O GPT-6.3 Astra propôs acrescentar a janela de descida ao painel de velocidade para comparar as etapas sem trocar de cenário. O Claude Opus 5.6 apontou que aplicar diretamente o máximo da janela poderia criar réplicas depois da queda. Também sugeriu estender a duração até a última redução possível e permitir saltar até a próxima mudança. O Astra conferiu a [ordem das operações](https://github.com/kubernetes/kubernetes/blob/master/pkg/controller/podautoscaler/horizontal.go#L1060-L1082) e o [cálculo da recomendação estabilizada](https://github.com/kubernetes/kubernetes/blob/master/pkg/controller/podautoscaler/horizontal.go#L1175-L1203) no controlador do Kubernetes.

O GPT-6.2 Sol implementou o motor e a interface em tarefas separadas. O Astra integrou as mudanças e escreveu os testes. O Antigravity permaneceu fora desta rodada.

## Decisão

Em **Capacidade e HPA no terminal → Relatório → Velocidade de escala do HPA**, a janela de descida pode ser de 0 ou 300 segundos. Mantivemos 0 como escolha inicial para reproduzir a [ADR-061](ADR-061-velocidade-hpa.md). O YAML explicita o valor escolhido. No Kubernetes, a [janela padrão de descida](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#default-behavior) é normalmente de 300 segundos. A subida permanece sem estabilização.

Com 300 segundos, a [interface](../../js/lab/ui.js) mostra a recomendação instantânea, a estabilizada, a escala aplicada e a causa da restrição. O [motor](../../js/lab/capacity.js) mantém duas sequências separadas.

1. As recomendações instantâneas alimentam a janela móvel da [ADR-060](ADR-060-estabilizacao-hpa.md). Na descida, o maior valor ainda válido fica limitado à escala atual. Uma recomendação antiga nunca provoca subida.
2. As mudanças efetivamente aplicadas determinam a base dos últimos 60 segundos para as [políticas da ADR-062](ADR-062-selecao-politicas-hpa.md). Só avaliamos a política quando a recomendação estabilizada difere da escala atual.

O histórico registra inclusive a troca de causa sem mudança de réplicas. **Próxima mudança** processa as leituras intermediárias de 15 segundos e para na próxima entrada ou no fim. Alterar a janela reinicia apenas o painel de velocidade.

## Exemplo verificado

Com subida e descida de um Pod por minuto, queda aos 75 segundos e estabilização de 300 segundos, a última recomendação alta ocorre aos 60 segundos.

| Instante | Instantânea | Estabilizada | Aplicada | Restrição |
| --- | ---: | ---: | ---: | --- |
| 60 s | 6 | 6 | 4 | Velocidade de subida |
| 75 s | 2 | 4 | 4 | Estabilização |
| 345 s | 2 | 4 | 4 | Estabilização |
| 360 s | 2 | 2 | 3 | Velocidade de descida |
| 420 s | 2 | 2 | 2 | Nenhuma |

Com a descida em `Disabled`, aos 360 segundos a causa muda de estabilização para bloqueio e a escala permanece em quatro.

## Alternativas e limites

- Um cronômetro iniciado na queda liberaria a redução aos 375 segundos, um passo depois da expiração da última recomendação alta.
- Reutilizar o histórico de recomendações para limitar a velocidade contaria réplicas que nunca foram criadas. Por isso, apenas mudanças efetivas entram na base das políticas.
- Uma demonstração separada duplicaria os controles. A janela zero continua disponível para observar a inversão rápida da ADR-061, que a retenção de 300 segundos encobre.
- O relógio usa passos fixos e a demanda é conhecida. Com a janela ativa, a simulação termina 465 segundos após a queda para acomodar até três períodos adicionais de redução. O cenário não mede latência de métricas, prontidão ou tempo de resposta de clusters reais.

## Evidências

Os [testes unitários](../../tests/unit/lab.test.mjs) verificaram a expiração, a ausência de subida após a queda, Max, Min, Disabled e a equivalência dos avanços de 15 e 60 segundos nas 18 configurações originais. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) reproduziram o exemplo nos dois idiomas a 360 px e verificaram o reinício e os valores de estabilização no YAML. O efeito sobre a aprendizagem ainda não foi medido.
