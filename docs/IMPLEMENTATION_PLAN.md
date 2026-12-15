# Kubernetes Visual — Plano de implementação

**16 incidentes implementados em 12/12/2026.** Na primeira demonstração, o aluno deve descobrir por que o Service `web` falhou, corrigir a causa e provar que o acesso voltou a funcionar. A lição atual continua disponível para quem quer aprender o método antes de praticar.

[Piloto de incidentes](#piloto-de-incidentes) · [16 incidentes](#catálogo-de-incidentes) · [Demais fases](#demais-fases) · [Validação](#validação-e-publicação) · [Roadmap](../ROADMAP.md)

## Ponto de partida

| Área | O que já funciona | Onde conferir |
|---|---|---|
| Curso | 29 lições principais com 324 passos e 5 extras com 66 passos. Total de 34 lições e 390 passos em cada idioma. O progresso do curso considera as 29 principais. | [Ordem e cenas](../data/scenes.js) · [Contagem do curso](../js/content.js) · [Paridade PT/EN](../tests/tools/i18n-parity.mjs) |
| Prática | Terminal nas 34 lições interativas, incluindo os 11 passos de `trouble`. Simuladores de falha de node, [interrupções](disruptions.md) e [rede](packet-path.md). | [Terminal](../js/term/lessons.js) · [Simulador](../js/sim/nodefail.js) · [Teste de interface](../tests/e2e/sim.spec.mjs) |
| Aprendizagem | 337 perguntas de lição e módulo, revisão espaçada, 200 questões de KCNA e 200 de KCSA. Cada tentativa usa 60 questões em 90 minutos. | [Perguntas](../data/recall/) · [Simulados](../data/quiz/) · [Cobertura](exam-coverage.md) |
| Entrega | Site estático, páginas por lição nos dois idiomas, Docker, testes e CI. As medições disponíveis do Lighthouse são as iniciais. | [Arquitetura](ARCHITECTURE.md) · [CI](../.github/workflows/ci-cd.yml) · [Relatórios](lighthouse/README.md) |

A numeração das fases foi preservada para rastrear as decisões anteriores. **O primeiro ciclo começou por T1.** O relógio S1 e o terminal já existem. O primeiro incidente dispensa rede por pacote, editor de YAML e simulação completa de permissões. Fazê-lo agora permite verificar se o aluno consegue investigar com os recursos atuais antes de ampliar os simuladores.

## Piloto de incidentes

### Fase 3 — Troubleshooting

A lição de troubleshooting dá acesso aos 16 casos. A [ADR-011](adr/ADR-011-guided-incidents.md) define a experiência de investigação. A [ADR-012](adr/ADR-012-terminal-sessions.md) define como o terminal pode relatar o que foi exibido sem compartilhar uma tentativa com a aula. T1 e T2 estão disponíveis localmente. A avaliação pedagógica com alunos segue pendente.

A [ADR-039](adr/ADR-039-advanced-terminal.md) reúne o shell em memória, a conclusão contextual por Tab, a prática de Deployment e a comprovação por arquivos no laboratório. Consulte o [roteiro de validação](VALIDACAO-LOCAL.md) e o [índice de decisões](adr/README.md).

Os dois primeiros casos começam com o mesmo chamado.

> O cliente não consegue acessar o Service `web`. Os pods estão em execução. Descubra a causa e restabeleça o acesso.

| O que o aluno verifica | Caso 01 · seletor | Caso 02 · prontidão |
|---|---|---|
| O seletor corresponde aos rótulos? | Não. O Service procura `app=wbe` e os pods têm `app=web`. | Sim. Ambos usam `app=web`. |
| Os pods estão prontos? | Sim. | Não. Os eventos mostram a falha da verificação de prontidão. |
| Que correção resolve? | Corrigir o seletor do Service. | Corrigir o caminho da verificação de prontidão e aguardar o novo resultado. |
| Como demonstrar a recuperação? | Consultar os destinos prontos e repetir a requisição original. | Conferir a mudança para pronto e repetir a mesma requisição. |

O segundo caso testa se o aluno aprendeu a distinguir causas. Reaplicar a correção do primeiro deve deixar o segundo com falha. A tela inicial, a URL e os textos acessíveis devem preservar o desafio. Cada caso usa um identificador neutro e reproduzível.

### Ordem de execução

| Entrega | Mudança observável | Critério para avançar |
|---|---|---|
| **T1.1 · Consultas confiáveis** | Corrigir namespace, seletores e a resposta de sucesso indevida quando não há destinos no terminal existente. Criar testes de regressão para `trouble-5`. | As três falhas da [ADR-012](adr/ADR-012-terminal-sessions.md#falhas-reproduzidas) deixam de ocorrer. Alias e filtros equivalentes devolvem os mesmos recursos. As sugestões de todas as lições continuam funcionando. |
| **T1.2 · Tentativa isolada** | Uma tentativa lê o estado do caso e devolve observações vinculadas à saída exibida. | Ao intercalar uma aula e duas tentativas, cada uma mantém seus recursos e histórico. Nenhuma recebe a saída pendente de outra. Filtros que ocultam um fato impedem seu registro. |
| **T1.3 · Caso 01 completo** | Abrir o laboratório diretamente ou pela aula, investigar, testar uma hipótese, corrigir, verificar e reiniciar. | Em PT e EN, testar tanto o diagnóstico com duas consultas quanto o caminho com dica. Um palpite incorreto não altera os recursos. Exigir uma nova consulta e um teste de acesso para concluir. |
| **T2.1 · Caso 02** | Resolver o mesmo chamado com causa diferente usando os mesmos controles. | A solução anterior falha. O caso é definido por dados e regras próprias, sem duplicar o terminal, a navegação ou a interface. O relatório final identifica a evidência que distinguiu os casos. |
| **T2.2 · Expansão** | Acrescentar os outros 14 incidentes em lotes independentes. | Cada caso satisfaz o contrato abaixo. Se o segundo caso exigir reescrever o fluxo, rever as ADRs antes de multiplicar cenários. |

**Demonstração de T1.3.** Abrir `#sim/incident/01` sem passar pela aula. Executar `k describe svc web` e `k get po --show-labels` em qualquer ordem. Comparar os dados, escolher uma causa, indicar a evidência e aplicar a correção. Conferir os destinos e repetir o acesso no diagrama. Reiniciar, pedir uma dica e concluir novamente. Voltar à aula com o progresso anterior intacto.

**Limite de escopo.** Ficam fora do piloto a edição livre de manifestos, um cluster persistente, pontuação, ranking e gravação da tentativa na revisão espaçada. O laboratório roda no navegador, sob demanda, com dados simulados.

### Catálogo de incidentes

Abra `#sim/incident/01` e use o seletor para alternar entre os casos. Cada troca inicia uma tentativa limpa. Os números identificam os casos e permitem links estáveis.

| Caso | Sintoma e foco da investigação | Prova de recuperação |
|---|---|---|
| 01 | Service inacessível · seletor divergente | Destinos prontos e requisição bem-sucedida |
| 02 | Service inacessível · readiness falhando | Pods prontos e requisição bem-sucedida |
| 03 | ImagePullBackOff · referência de imagem | Imagem obtida e contêiner iniciado |
| 04 | CrashLoopBackOff · configuração ausente | Inicialização bem-sucedida e reinícios estáveis no intervalo do caso |
| 05 | OOMKilled · limite de memória | Mesma carga termina sem nova interrupção |
| 06 | Pending · capacidade de CPU | Pod atribuído a um node e executando |
| 07 | FailedMount · referência de volume | Volume montado e arquivo esperado disponível |
| 08 | PVC Pending · provisionamento | Claim vinculado e consumido pelo pod |
| 09 | Node NotReady · kubelet | Node pronto e carga atendida |
| 10 | API indisponível · componente do control plane | Consulta à API volta a responder |
| 11 | Pods sem node · scheduler parado | Pod recebe node sem alterar o pedido de CPU |
| 12 | Nome interno não resolve · DNS | Cliente original resolve o nome e acessa o serviço |
| 13 | Acesso falha para uma origem · NetworkPolicy | Fluxo autorizado funciona e o controle negativo continua bloqueado |
| 14 | Rota externa falha · Ingress ou Gateway | Host e caminho originais chegam ao backend esperado |
| 15 | Operação negada · RBAC | A identidade executa a operação necessária e continua sem permissão extra |
| 16 | HPA sem métricas | Métrica disponível e decisão de escala explicável sob carga |

**Cobertura da simulação.** Os [casos 03–16](../js/sim/catalog.js) oferecem consultas com respostas determinísticas antes e depois da correção. O comando `help` lista o repertório do caso. O caso 15 simula permissões da identidade `report`. O caso 16 apresenta uma decisão de escala fixa. O [simulador de rede](packet-path.md) usa o mesmo filtro de endpoints e pode ser usado separadamente. A carga variável faz parte de A1.

### Contrato de um caso

O plano anterior mencionava dez itens sem enumerá-los. Esta é a ficha proposta para revisar cada novo incidente.

| Preparação | Investigação | Resolução |
|---|---|---|
| 1. ID e objetivo | 4. Consultas, saídas, logs e eventos pertinentes | 8. Correção e mudança de estado |
| 2. Sintoma em PT e EN | 5. Evidências que distinguem as causas | 9. Teste de recuperação e controle negativo |
| 3. Estado inicial reproduzível | 6. Dica de investigação | 10. Explicação final com lição, fonte e data |
| | 7. Hipóteses com feedback | |

Uma lição existente serve como referência e só conta como laboratório quando houver uma tentativa completa testada.

## Demais fases

### Fase 1 — Fundação

F1–F7 e F9 entregues. F8 tem metadados, sitemap e testes. A conferência externa do preview no LinkedIn continua sem registro de conclusão. Manter a versão de referência em [data/meta.js](../data/meta.js) e conferir mudanças de conteúdo nas fontes oficiais. Permanecem no plano os selos de maturidade por versão (P7) e as referências por lição (P8).

### Fase 2 — Simulações

S1, S2, [S3](disruptions.md) e [S4](packet-path.md) entregues localmente. A [ADR-013](adr/ADR-013-packet-path.md) registra como o caminho da requisição usa os destinos prontos do terminal. O [laboratório S5](adr/ADR-025-deployment-yaml.md) permite editar réplicas, imagem, seletor de Service, porta de destino, caminho de Ingress, prontidão e pedido de CPU em `#sim/yaml`.

| ID | Primeiro resultado | Critério de conclusão |
|---|---|---|
| S3 · entregue | Comparar duas das seis interrupções em `#sim/compare`, pela lição `nodefail`. | Tabela e animações distinguem restart, substituição, falha, drain, desligamento gracioso, eviction e o papel do PDB. Mostrar identidade, disponibilidade e tempo. |
| S4 · entregue | Em `#sim/packet`, enviar uma requisição ao Service, registrar origem, destino, portas e endpoint escolhido. | Mostrar mesmo pod, mesmo node e outro node, alterações DNAT/SNAT quando aplicáveis, políticas e bloqueios. Separar objetos, controle e caminho real. Comparar Ingress e Gateway, incluir eBPF e MetalLB. |
| S5 · implementado | Editar `replicas` de 0 a 10 num exemplo de Deployment. | Explicar e destacar o trecho ativo, permitir cópia, recusar valor inválido sem perder o estado válido e sincronizar YAML, diagrama e consultas. |

### Fase 4 — Autoscaling

A1 e A2 implementados no [Playground de autoscaling](adr/ADR-026-autoscaling.md). O menu 07. Extras abre `#sim/scaling`. A interface inclui HPA com gráficos e controle de métricas, VPA, capacidade fixa, Cluster Autoscaler, Karpenter e KEDA com RabbitMQ. O aluno pode importar réplicas e condições de roteamento da ADR-025 e voltar no tempo com S1.

#### Plantões SRE progressivos

A [ADR-033](adr/ADR-033-sre-shifts.md) organiza seis grupos de incidentes. Há sete ambientes locais de `#sim/oncall/01` até `#sim/oncall/07`. P1 inclui teto do HPA, métricas ausentes, capacidade fixa e uma variante de rede. P2 inclui disputa por conexões. P3 simula vazamento de memória e reversão de versão. P4 combina saturação de CPU e banco. O piloto de P5 permite sortear outro ambiente e analisar o relatório com ChatGPT ou Claude. O banco conserva a fila entre ciclos. As prévias 08 a 11 cobrem falha de zona, exceção de orçamento, falha regional com banco e agendamento por memória. A prévia 12 começa com o serviço saudável e oferece nove variantes temporizadas. A integração ao desempenho depende de validação com alunos.

### Fase 5 — Plataforma educacional

**Revisão adaptativa entregue localmente em 12/12/2026.** As ADRs 014 a 020 cobrem histórico de resultados, competências, prioridades, sessões com IA, avaliação JSON, painel diário e backup. O [guia da revisão](adaptive-review.md) descreve o fluxo e os limites. A validação pedagógica dos pesos com estudantes segue pendente.

| ID | Entregue | Próximo resultado verificável |
|---|---|---|
| E1 | Páginas, dicas e checklist CKA, CKAD e CKS. | Implementado localmente. Sete trilhas no menu do curso, incluindo CKS, com objetivos, pré-requisitos sugeridos, progresso compartilhado e links próprios ao lado dos favoritos. A seleção da trilha dura até recarregar a página. |
| E2 | Perguntas por lição, revisão de módulo, simulados e revisão espaçada de erros. | Implementado localmente. A revisão filtra por KCNA e KCSA sem duplicar respostas ou alterar prazos de itens ocultos. |
| E3 | Progresso, checklist, revisão, histórico de respostas, backup e restauração com prévia. | Implementado localmente. Retomada e favoritos por passo, com reinício confirmado das lições e checklists na área de backup (ADR-020). |
| E4 | Busca de lições. | Implementado localmente. Glossário PT/EN com 15 verbetes, definição, lição e fonte oficial. Busca por termo no cabeçalho e por termo ou definição no glossário. |

A [ADR-008](adr/ADR-008-retrieval-and-spaced-review.md) tem as etapas implementadas. O conteúdo A–E da [ADR-009](adr/ADR-009-community-suggestions-mesh-delivery.md) está no código. A [ADR-010](adr/ADR-010-burmese-locale.md) tem uma prévia pública da interface e da introdução. Faltam completar 33 lições e revisar cada módulo.

### Fase 6 — Consolidação

- **C1 · Acessibilidade.** Testar teclado, foco, contraste e equivalência textual desde o piloto. Para a auditoria WCAG 2.2 AA, combinar axe e revisão manual. O [teste de movimento](../tests/e2e/motion.spec.mjs) preserva a animação didática com pausa manual. Rever a antiga meta de parar pacotes automaticamente antes de alterar esse comportamento.
- **C2 · Desempenho.** Idioma da lição sob demanda entregue. Medir o custo dos bancos de revisão, verificar deslocamentos no celular e conferir o carregamento da fonte já hospedada localmente. Executar `make lighthouse NAME=after` nas mesmas condições da [medição inicial](lighthouse/README.md). Registrar diferenças mobile e desktop e justificar desvios da meta de 90 em desempenho.
- **C3 · Páginas por lição.** Páginas e sitemap entregues. O [gerador](../scripts/gen-lesson-pages.mjs) omite a data de modificação sem fonte confiável e mantém as 69 URLs.

## Validação e publicação

1. Reproduzir o problema com teste antes da correção. Para cada entrega, rodar `make test` (unitários, paridade PT/EN e Playwright). A [ADR-040](adr/ADR-040-selective-tests.md) define a seleção de E2E, links e manifestos nos PRs. A main mantém todas as verificações.
2. Para o laboratório, testar caminhos independente e assistido, hipótese errada, nova verificação, reinício, troca de idioma e navegação durante saída pendente. Conferir teclado, celular e abertura por `file://`. Verificar que `#trouble-5` e `#sim/nodefail` continuam acessíveis.
3. Demonstrar os dois casos sem revelar qual é qual. Registrar a evidência citada pelo aluno e se conseguiu verificar a recuperação. Se bastar repetir a primeira resposta, ajustar o exercício.
4. Atualizar este plano e o [roadmap](../ROADMAP.md) com a entrega verificada. Registrar decisões nas [ADRs](adr/) e mudanças do produto no [changelog](../CHANGELOG.md). Prévia local com `make up`. Publicação no GitHub Pages continua sujeita à autorização do autor.

Para consultar o planejamento anterior sem modificar a árvore de trabalho, usar `git show d2253f1:docs/IMPLEMENTATION_PLAN.md`.
