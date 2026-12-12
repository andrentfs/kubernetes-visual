# Comparar interrupções

Abra **Quando um node cai → Comparar interrupções** ou use `#sim/compare`. Escolha um dos três exemplos, avance com **Próximo evento** e use ← e → para examinar a transição segundo a segundo. A tecla R reinicia o par. Mudar uma interrupção ou o valor de `minAvailable` volta ao instante zero.

A e B são cópias independentes do mesmo Deployment. Cada uma começa com três réplicas prontas em três nodes. A interrupção ocorre no segundo 1 e afeta `api-3` no `node-3`. As outras duas réplicas continuam atendendo.

## O que observar

- **Reinício e exclusão.** Pare em 0:04 e compare os UIDs. Reiniciar o contêiner preserva o pod. Na exclusão, a nova réplica tem outro UID mesmo quando o scheduler escolhe o mesmo node. Os identificadores `#c` e `#d` representam UIDs abreviados. Veja o [ciclo de vida dos pods](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/).
- **Drain e PDB.** Compare `minAvailable` 2 e 3. O drain torna o node indisponível para novos agendamentos e pede uma remoção pela API de Eviction. No segundo caso, a resposta HTTP 429 mantém o pod em execução. Troque o drain por Eviction via API e observe que o node continua elegível. A exclusão direta dispensa essa consulta ao PDB. Veja [drain](https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/), [Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/) e [interrupções](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/).
- **Falha e desligamento.** Nos dois cenários o PDB exige três réplicas. Na falha, a última renovação do Lease ocorreu em 0:00. Até 0:51, os destinos anunciados como prontos ainda incluem a réplica inacessível. O outro cenário pressupõe [desligamento gracioso configurado](https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/) e tempo para o kubelet encerrar o pod localmente.

## Tempos do exemplo

“Com 2 de 3” mede a duração da capacidade reduzida. O Service continua com duas réplicas acessíveis. A linha de identidade acompanha a réplica substituta desde a criação, mesmo se o objeto anterior ainda estiver em Terminating.

| Interrupção | Retorno a 3/3 | Tempo com 2/3 | Identidade ao final |
|---|---|---|---|
| Reinício do contêiner | 0:04 | 3 s | api-3 no node-3 |
| Exclusão direta ou Eviction permitida | 0:07 | 6 s | api-4 no node-3 |
| Drain permitido | 0:07 | 6 s | api-4 no node-1 |
| Drain ou Eviction bloqueados | Sempre em 3/3 | 0 s | api-3 no node-3 |
| Desligamento gracioso | 0:09 | 8 s | api-4 no node-1 |
| Falha do node | 5:56 | 355 s | api-4 no node-1 |

A falha herda os parâmetros iniciais de [S2](../js/sim/nodefail.js). O primeiro instante após 50 s é 0:51. A tolerância de 300 s termina em 5:51 e o novo pod leva 5 s para ficar pronto. O antigo permanece em Terminating enquanto o node estiver inacessível neste modelo. Ajustes manuais em S2 ficam restritos à simulação livre.

Os prazos da aplicação, a reação dos controladores, a propagação dos endpoints e a escolha do node são simplificações didáticas. Há capacidade para agendar a substituição. O modelo avalia uma única tentativa de Eviction, sem outras interrupções concorrentes. Os tempos de um cluster real podem variar.

O [modelo](../js/sim/disruptions.js) e a [interface](../js/sim/compare.js) seguem a [ADR-004](adr/ADR-004-simulation-engine.md). Há testes do [relógio e das transições](../tests/unit/disruptions.test.mjs) e testes de [navegação e controles](../tests/e2e/disruptions.spec.mjs).
