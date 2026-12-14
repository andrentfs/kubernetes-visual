# ADR-026 — Playground de autoscaling

**Implementada localmente · A1 e A2** · [Relógio](ADR-004-simulation-engine.md) · [Laboratórios YAML](ADR-025-deployment-yaml.md)

## Contexto

Um aumento de tráfego pode gerar mais réplicas do que o cluster comporta. Para distinguir demanda, capacidade e prontidão, o aluno precisa inspecionar o instante anterior e o posterior ao agendamento. O site deve continuar estático e funcionar em português e inglês.

## Decisão

Usar o [motor existente](../../js/sim/engine.js) para reproduzir ciclos de 15 segundos em sessões de 15 a 90 minutos simulados, em incrementos de 5 minutos. A duração inicial é 15 minutos. A seleção vale para todos os cenários durante a navegação e permanece ao reiniciar. Encurtar a sessão limita o relógio ao novo fim. Ampliar a duração permite continuar do ponto atual. HPA e VPA aceitam até 900 req/s, com atalhos para 30, 300 e 900. O [modelo](../../js/sim/scaling.js) não acessa o DOM. A [interface](../../js/sim/scaling-ui.js) carrega sob demanda. Cada ajuste avança um ciclo e pausa a reprodução. Ao voltar e mudar uma entrada, o motor descarta os eventos posteriores à nova ação. Cada cenário mantém sua linha do tempo em memória até reiniciar ou recarregar a página.

| Exercício | Experimento | Evidência esperada |
|---|---|---|
| `#sim/scaling` | Com os padrões, escolher Pico e avançar um ciclo | Dez réplicas desejadas, quatro prontas e seis pendentes. Com dois novos nodes, dez prontas e CPU em 60%. |
| Capacidade | Reiniciar e escolher capacidade fixa ou Karpenter antes do pico | Capacidade fixa mantém seis pendências. Karpenter provisiona um node de 2000m. |
| Estabilização | Após o pico estabilizar, reduzir a carga para 30 req/s | A recomendação cai para uma réplica. O número desejado aguarda a saída das recomendações altas da janela. |
| Rota | Selecionar Ingress 404 ou Service sem destinos | A demanda no backend cai a zero. Desligar métricas mantém a configuração e abre uma lacuna no gráfico. |
| `#sim/scaling/vpa` | Gerar o mesmo pico | Dois pods com pedidos de 900m e 288 Mi cada. Um aguarda capacidade. |
| `#sim/scaling/queue` | Adicionar 100 mensagens e iniciar a reprodução | Um consumidor é ativado, a frota cresce, a fila esvazia e a frota chega a zero. |

### Plantão SRE e orçamento

O módulo 07. Extras reúne o Playground e o [desafio de plantão](ADR-033-sre-shifts.md). No treino livre em `#sim/scaling/oncall`, o aluno assume uma loja com 900 req/s, 12 pods prontos, três nodes de 1000m e uso de CPU equivalente a 150% dos pedidos. O HPA recomenda 23 pods para uma meta de 80%, mas o teto de 12 impede a criação de pods pendentes. O [Karpenter](https://karpenter.sh/docs/concepts/) entra em ação quando existem pods sem capacidade para agendamento.

- A decisão permite alterar o máximo do HPA ou fixar de 1 a 48 réplicas. O modo manual suspende o HPA na simulação até a reativação explícita. A previsão calcula o próximo ciclo e inclui as máquinas solicitadas, sem avançar o relógio.
- O orçamento é US$ 0,60/h. Cada node de 1000m custa US$ 0,10/h e cada node de 2000m custa US$ 0,18/h. São valores fictícios para treinar decisões. O acumulado integra o custo dos nodes ativos em cada intervalo de 15 segundos. Voltar no tempo restaura também o gasto.
- Com 23 pods, o Karpenter pode adicionar um node de 2000m e outro de 1000m, atingindo US$ 0,58/h. Se a última máquina estiver subutilizada e todos os seus pods couberem em 1000m, a consolidação simulada permite trocá-la sem modelar drenagem ou interrupções.
- Para encerrar o pico, o serviço deve atender a carga com CPU dentro da meta, métricas disponíveis, sem pendências e respeitando o orçamento. A fase final reduz o tráfego a 60 req/s e exige HPA ativo, dois pods e um node. O exercício não mede latência real nem executa operações em nuvem.

### Integração com os exercícios YAML

Depois de abrir o editor, a ação **Usar réplicas e rota do YAML** no HPA lê uma cópia da última configuração aplicada na mesma aba. Considera réplicas, caminho selecionado no Ingress, seletor, porta e prontidão. Recursos não visitados começam funcionais, com duas réplicas por padrão. As tags e os pedidos do exercício de CPU ficam isolados. A importação não modifica o editor. Com zero réplicas há uma ação de reativação manual. No ciclo seguinte a uma aplicação, o HPA volta a avaliar a demanda.

## Modelo e limites

- **HPA.** Um pedido de CPU de 250m por pod e demanda de 5m por req/s entregue. A recomendação bruta é o teto de réplicas prontas × utilização média / meta. A fórmula mostra a amostra anterior à decisão. O painel e o gráfico usam a utilização após a redistribuição. O modelo usa tolerância de 10%, limites e estabilização de redução. Representa ausência total de métricas, sem simular amostras parciais, atrasos de coleta ou todas as políticas de velocidade.
- **VPA.** Cenário separado com aplicação imediata, dois pods, margem de 20% e arredondamento para cima em passos de 50m e 32 Mi. A memória por pod parte de 64 Mi mais 1 Mi por req/s por pod. Não simula histórico estatístico, evicções nem limites de memória do node.
- **Capacidade.** Só os pedidos de CPU limitam o agendamento. Cluster Autoscaler usa um grupo de 1000m. Karpenter escolhe entre 1000m e 2000m. Capacidade solicitada chega no próximo ciclo. A distribuição compacta os pods e remove nodes extras vazios após dois ciclos. A opção fixa retorna a um node. Tamanhos e tempos são escolhas didáticas.
- **KEDA.** O primeiro ciclo com fila ativa um consumidor. Nos demais ciclos, o modelo divide mensagens pela meta e arredonda para cima, limitado ao máximo de consumidores. Cada consumidor pronto processa até cinco mensagens por ciclo. Após 30 segundos de observações vazias, a escala volta a zero.

As simulações não enviam comandos a clusters ou brokers. O treino exploratório não altera notas ou retenção.

## Verificação e referências

[Testes do modelo](../../tests/unit/scaling.test.mjs) e [testes de navegador](../../tests/e2e/scaling.spec.mjs) cobrem volta no tempo, cenários alternativos, filas, entrada pelo curso, troca de idioma, integração com YAML e telas pequenas.

Referências de comportamento para [HPA](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/), [VPA](https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/), [autoscaling de nodes](https://kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) e [RabbitMQ no KEDA](https://keda.sh/docs/latest/scalers/rabbitmq-queue/).
