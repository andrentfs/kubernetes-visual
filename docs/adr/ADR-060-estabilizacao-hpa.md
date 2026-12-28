# ADR-060 — Estabilização do HPA na redução de réplicas

**Aceita e implementada em 27/12/2026**

## Pergunta e debate

Por que o número de réplicas pode permanecer alto depois que a demanda cai? Como demonstrar o efeito de um segundo pico sem obrigar o aluno a esperar cinco minutos?

O GPT-6.3 Astra propôs um relógio manual opcional com subida imediata e uma janela de 300 segundos. O Claude Opus 5.6 contestou a ideia de que qualquer novo pico reiniciaria o prazo da escala anterior. Recomendou um segundo pico menor para distinguir os comportamentos e alertou que o controlador pode reconciliar várias vezes por comando. Contar cada reconciliação como uma amostra faria o tempo depender dos comandos digitados.

O Astra conferiu a [documentação do Kubernetes sobre estabilização](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#stabilization-window) e escolheu uma demonstração independente no relatório. O GPT-6.2 Sol implementou o motor e a interface. O Astra integrou e testou o resultado. O Antigravity ficou fora desta rodada a pedido do usuário.

## Decisão

O relatório de **Capacidade e HPA no terminal** oferece a seção opcional **Estabilização do HPA**. A [ADR-058](ADR-058-capacidade-hpa.md) mantém a recuperação imediata e a [ADR-059](ADR-059-comparacao-pico.md) continua permitindo testar outros requests. A demonstração usa um exemplo fixo, independente dos ajustes da tentativa, para que os dois picos produzam recomendações diferentes.

Cada Pod solicita 500 mCPU, com meta de 60% e escala de 2 a 6 réplicas. O [motor](../../js/lab/capacity.js) reutiliza o [cálculo de demanda do laboratório](../../js/lab/cluster.js). A cada 15 segundos simulados registra a recomendação instantânea. Aplica a maior recomendação cuja idade seja menor que 300 segundos. Em caso de empate, indica a amostra mais recente. O botão de 60 segundos processa também as amostras intermediárias.

| Instante | Demanda (mCPU) | Recomendação instantânea | Réplicas aplicadas | Motivo |
| --- | ---: | ---: | ---: | --- |
| 0 s | 1200 | 4 | 4 | Primeiro pico |
| 15 s | 300 | 2 | 4 | A primeira recomendação continua na janela |
| 240 s | 900 | 3 | 4 | O pico menor tem prazo próprio |
| 255 s | 300 | 2 | 4 | A recomendação de quatro ainda prevalece |
| 300 s | 300 | 2 | 3 | A primeira amostra expira e a de 240 s permanece |
| 540 s | 300 | 2 | 2 | A amostra de 240 s expira |

A [interface](../../js/lab/ui.js) convida o aluno a prever a escala aos 300 segundos, identifica a amostra que determina a escala e registra apenas as mudanças. Fechar a seção preserva a posição. Reiniciar afeta apenas a demonstração.

## Alternativas e limites

- Descartamos um cronômetro único reiniciado pelo segundo pico. Ele manteria quatro réplicas até 540 segundos e ocultaria a etapa com três.
- Inserir a espera no terminal poderia confundir uma retenção normal com falha no critério de recuperação. Também misturaria o relógio da demonstração com idades e novas tentativas dos Pods. Preferimos deixar o aluno avançar e repetir a demonstração no relatório.
- Uma sequência estática não permitiria avançar até a próxima amostra e conferir a previsão. Adiamos a edição da janela e das políticas de velocidade.
- Os intervalos e a expiração exata são convenções do exercício. A simulação usa demanda conhecida, sem latência de métricas, tolerância ou agendamento de Pods. Os tempos não são uma previsão para um cluster real.

## Evidências

Os [testes unitários](../../tests/unit/lab.test.mjs) confirmaram os valores da tabela, inclusive a retenção aos 285 e 525 segundos. O avanço de 195 para 255 segundos preservou a amostra de 240 segundos. A execução com saltos produziu o mesmo histórico que a sequência de passos de 15 segundos.

Nos [testes de navegador](../../tests/e2e/lab.spec.mjs), a demonstração em português e inglês preservou o resultado de uma tentativa com request de 400 mCPU. A navegação por teclado, o reinício e o experimento da ADR-059 funcionaram após o avanço. A versão em inglês não teve rolagem horizontal a 360 px. Esses testes verificam o simulador, sem medir aprendizagem.
