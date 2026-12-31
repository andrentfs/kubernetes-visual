# Decisões do Kubernetes Visual

Revisão local de 14/12/2026 · [Roteiro para experimentar as mudanças](../VALIDACAO-LOCAL.md) · [Plano](../IMPLEMENTATION_PLAN.md)

O índice resume o estado observado no repositório. A última coluna aponta para a implementação, configuração ou teste que permite conferir cada decisão. O estado de uma publicação anterior e a eficácia pedagógica exigem verificações próprias. Os números 027 a 032 estão reservados conforme a ADR-033.

## Debates entre modelos

- [29/12/2026 · Memória fragmentada entre dois nós](ADR-075-fragmentacao-memoria.md) — por que a soma das sobras pode enganar.
- [29/12/2026 · E se o node-1 fosse maior?](ADR-074-memoria-adicional-no.md) — memória adicional para o próximo Pod e para todas as réplicas.
- [29/12/2026 · Quanto cabe por Pod no pico?](ADR-073-memoria-por-pod.md) — reservas do nó e efeito de 1 MiB por réplica.
- [29/12/2026 · Memória e agendamento no pico](ADR-072-memoria-agendamento-hpa.md) — como distinguir réplicas desejadas, prontas e pendentes nos dois planos.
- [29/12/2026 · Reservas no pico do HPA](ADR-071-reservas-pico-hpa.md) — comparação entre manter o teto e manter 500 mCPU por Pod.
- [29/12/2026 · Request mínimo de CPU no HPA](ADR-070-request-minimo-hpa.md) — por que duas leituras de 60% podem exigir quantidades diferentes de réplicas.
- [29/12/2026 · Previsão de réplicas do HPA](ADR-069-previsao-replicas-hpa.md) — comparação entre a necessidade calculada e o teto de cada perfil.
- [29/12/2026 · Perfis variados do HPA](ADR-068-perfis-hpa.md) — sorteios independentes de carga e causa.
- [29/12/2026 · Reforço adaptativo do HPA](ADR-067-reforco-adaptativo-hpa.md) — prática dirigida por erros recentes sem alterar a avaliação.
- [29/12/2026 · Leituras do HPA no momento da hipótese](ADR-066-evidencias-hipotese-hpa.md) — comparação com o alerta inicial e a recuperação, inclusive após reinício.
- [29/12/2026 · Momento da hipótese no HPA](ADR-065-contexto-hipotese-hpa.md) — como distinguir diagnóstico, intervenção e recuperação sem perder o terminal.
- [28/12/2026 · Diagnóstico de incidentes do HPA](ADR-064-diagnostico-hpa.md) — primeira hipótese e recuperação do checkout em três alertas.
- [27/12/2026 · Estabilização e velocidade do HPA](ADR-063-hpa-integrado.md) — como identificar a regra que restringe a redução.
- [27/12/2026 · Políticas percentuais e seleção no HPA](ADR-062-selecao-politicas-hpa.md) — escolha entre Pods e Percent por direção.
- [27/12/2026 · Velocidade de escala do HPA](ADR-061-velocidade-hpa.md) — limites de subida e descida com base comum de 60 segundos.
- [27/12/2026 · Estabilização do HPA](ADR-060-estabilizacao-hpa.md) — dois picos e a redução de réplicas em uma janela móvel.
- [27/12/2026 · Comparação de capacidade no pico](ADR-059-comparacao-pico.md) — entrada, resolução e teste isolado de outros requests.
- [27/12/2026 · Capacidade e HPA no terminal](ADR-058-capacidade-hpa.md) — métrica ausente, pico de CPU e agendamento por memória.
- [27/12/2026 · Plantão dinâmico](ADR-057-plantao-dinamico.md) — pressão de memória e acesso intermitente em rodadas controladas pelo aluno.
- [27/12/2026 · Revisão guiada dos incidentes](ADR-056-revisao-guiada.md) — comparação de leituras e estratégias de referência após o plantão.
- [27/12/2026 · Central de operações SRE](ADR-055-central-operacoes-sre.md) — como relacionar intervenções e disponibilidade sem antecipar o diagnóstico.
- [27/12/2026 · Ampliação do plantão SRE](ADR-054-incidentes-plantao.md) — como preservar os cenários anteriores e verificar falhas de Pods, rede, armazenamento e serviços.
- [27/12/2026 · Treino adaptativo](ADR-053-treino-adaptativo.md) — como escolher o próximo par de incidentes e explicar a recomendação.
- [27/12/2026 · Histórico de desempenho](ADR-052-historico-plantao.md) — quais plantões comparar e quando sugerir reforço.
- [27/12/2026 · Post-mortem interativo](ADR-051-post-mortem-plantao.md) — como revisar impacto, causa técnica e prevenção sem alterar a nota.
- [27/12/2026 · Recuperação parcial](ADR-050-recuperacao-parcial.md) — por que o HTTP pode voltar antes da recuperação completa e como dividir o trabalho entre modelos.
- [27/12/2026 · Observabilidade do plantão](ADR-049-observabilidade-plantao.md) — como revisar intervenções sem copiar comandos para o relatório.
- [27/12/2026 · Do treino individual ao plantão SRE](ADR-048-debates-laboratorio.md) — cinco debates sobre sorteio, histórico de erros, limites da simulação, missões e avaliação do plantão.

## Fechamento do ciclo local

- **001–009, 011–026 e 040** · Entregas presentes no repositório. As decisões de publicação das ADRs 001, 005 e 021 são regidas pela 024. As ADRs 011 e 023 ainda pedem observação de alunos para aferir o aprendizado.
- **033–039** · Sete pilotos com testes locais aprovados. A validação com alunos continua aberta. Os seis grupos de plantão têm exemplos, com 7 ambientes no sorteio e 5 prévias. Os 18 exercícios candidatos da 038 não equivalem a 18 exercícios entregues. O terminal cobre as operações modeladas da 039.
- **010** · Proposta parcial. Interface do catálogo e lição introdutória em prévia pública para revisão (`/review-my/`). Restam 33 lições para completar. O novo idioma permanece indisponível até a tradução, revisão e decisão de publicação.

Para avaliar os pilotos, use o [roteiro de validação](../VALIDACAO-LOCAL.md). O painel do curso não recebe pontos de plantão. A criação de competências e a deduplicação precisam de validação antes de qualquer integração.

## Inventário

| Decisão | Situação local e pendências | Onde conferir |
|---|---|---|
| [001 Docker e site estático](ADR-001-docker-first.md) | Implementada. A publicação segue a 024. | [docker-compose.yml](../../docker-compose.yml) |
| [002 Separação por responsabilidade](ADR-002-file-structure.md) | Scripts clássicos com ordem explícita. | [index.html](../../index.html) |
| [003 Idioma sob demanda](ADR-003-lazy-language.md) | O registro local restringe a escolha aos idiomas disponíveis. | [boot.js](../../js/boot.js) |
| [004 Motor de simulação](ADR-004-simulation-engine.md) | Relógio, ações e retorno no tempo. | [sim.test.mjs](../../tests/unit/sim.test.mjs) |
| [005 Páginas estáticas](ADR-005-lesson-pages.md) | 35 lições em dois idiomas, mais sitemap. Publicação pela 024. | [pages.test.mjs](../../tests/unit/pages.test.mjs) |
| [006 Manifestos](ADR-006-kubeconform.md) | Extração e verificações locais. O kubeconform da esteira é uma etapa separada. | [manifests.test.mjs](../../tests/unit/manifests.test.mjs) |
| [007 Licenças](ADR-007-license.md) | MIT para código e CC BY 4.0 para conteúdo. | [LICENSE](../../LICENSE) · [LICENSE-CONTENT.md](../../LICENSE-CONTENT.md) |
| [008 Recuperação ativa](ADR-008-retrieval-and-spaced-review.md) | Perguntas, agendamento e revisão com filtros KCNA e KCSA. | [recall.test.mjs](../../tests/unit/recall.test.mjs) · [srs.test.mjs](../../tests/unit/srs.test.mjs) |
| [009 Extras da comunidade](ADR-009-community-suggestions-mesh-delivery.md) | Conteúdo A–E e changelog presentes. Comunicação externa não verificada. | [extras-references.md](../../docs/extras-references.md) · [CHANGELOG.md](../../CHANGELOG.md) |
| [010 Birmanês](ADR-010-burmese-locale.md) | Proposta parcial. Prévia pública com fallback em inglês, auditoria por campo e perguntas por ID. Revisão linguística pendente. | [locales.js](../../js/locales.js) · [pages.test.mjs](../../tests/unit/pages.test.mjs) |
| [011 Incidentes](ADR-011-guided-incidents.md) | 16 casos no catálogo. Validação pedagógica pendente. | [catalog.test.mjs](../../tests/unit/catalog.test.mjs) |
| [012 Sessões do terminal](ADR-012-terminal-sessions.md) | Isolamento e evidências por linha, revisão e página. | [incidents.test.mjs](../../tests/unit/incidents.test.mjs) |
| [013 Caminho de rede](ADR-013-packet-path.md) | Seleção de endpoints e rastreamento de requisições. | [packet.spec.mjs](../../tests/e2e/packet.spec.mjs) |
| [014 Histórico](ADR-014-learning-history.md) | Registro local limitado e arquivo de totais diários. | [evidence.js](../../js/recall/evidence.js) · [activity.js](../../js/recall/activity.js) |
| [015 Competências](ADR-015-competencies.md) | Questões e etapas de incidentes vinculadas ao catálogo. | [study.test.mjs](../../tests/unit/study.test.mjs) |
| [016 Prioridades](ADR-016-adaptive-review.md) | Seleção de revisão com base na prática disponível. | [study.js](../../js/recall/study.js) |
| [017 Estudo com IA](ADR-017-study-prompts.md) | Prompts e compartilhamento opcional. Provedores reais fora da validação. | [share.spec.mjs](../../tests/e2e/share.spec.mjs) |
| [018 Avaliações](ADR-018-external-feedback.md) | Importação com formato definido, separada das notas locais. | [exchange.js](../../js/recall/exchange.js) · [study.spec.mjs](../../tests/e2e/study.spec.mjs) |
| [019 Plano diário](ADR-019-daily-plan.md) | Treino com retomada, troca e registro de confiança. | [training.spec.mjs](../../tests/e2e/training.spec.mjs) |
| [020 Backup](ADR-020-progress-backup.md) | Exportação e restauração locais. | [study.spec.mjs](../../tests/e2e/study.spec.mjs) |
| [021 Verificação de código](ADR-021-semgrep.md) | Configuração de análise local e CI. Sem execução remota nesta rodada. | [semgrep.py](../../scripts/semgrep.py) · [ci-cd.yml](../../.github/workflows/ci-cd.yml) |
| [022 Meu desempenho](ADR-022-performance.md) | Filtros de origem, autonomia, foco e reteste. Indicadores de estudo sem garantia de aprovação. | [performance.spec.mjs](../../tests/e2e/performance.spec.mjs) |
| [023 Personalização](ADR-023-personalized-learning.md) | Treino, mapa, consistência e prontidão. Aferição com alunos permanece aberta. | [knowledge.spec.mjs](../../tests/e2e/knowledge.spec.mjs) · [insights.spec.mjs](../../tests/e2e/insights.spec.mjs) |
| [024 Publicação](ADR-024-pages-security.md) | Artefato estático selecionado após o CI. Nenhum envio nesta rodada. | [package-pages.sh](../../scripts/package-pages.sh) |
| [025 YAML](ADR-025-deployment-yaml.md) | Exercícios visuais e distribuição de pods compartilhada com a prática da 039. | [yaml.spec.mjs](../../tests/e2e/yaml.spec.mjs) |
| [026 Autoscaling](ADR-026-autoscaling.md) | HPA, VPA, KEDA e capacidade em Extras. Tempos e tarifas didáticos. | [scaling.spec.mjs](../../tests/e2e/scaling.spec.mjs) |
| [033 Plantões](ADR-033-sre-shifts.md) | Sete ambientes no sorteio e cinco prévias opcionais. A prévia 11 inclui agendamento por memória. Falta validação pedagógica. | [shift.js](../../js/sim/shift.js) |
| [034 Comunicação](ADR-034-simulated-alerts.md) | Canal simulado, destinatários e confirmação de avisos. Alertas idênticos preservam o texto da região ao vivo. | [shift.spec.mjs](../../tests/e2e/shift.spec.mjs) |
| [035 Serviço](ADR-035-service-objectives.md) | Balanço de compras, p95 estimado, estabilidade e fila de reconexões. Valores didáticos. | [shift.test.mjs](../../tests/unit/shift.test.mjs) |
| [036 Custos](ADR-036-simulated-costs.md) | Custo projetado, acumulado e prévia de exceção com prazo. | [scaling.js](../../js/sim/scaling.js) · [shift.test.mjs](../../tests/unit/shift.test.mjs) |
| [037 Análise do plantão](ADR-037-shift-review.md) | Relatório com evidências da tentativa, comparação na aba e prévia de IA sem pontuação no painel. Integração depende de critérios validados. | [shift.spec.mjs](../../tests/e2e/shift.spec.mjs) |
| [038 Surpresas](ADR-038-surprise-shifts.md) | Sorteio sem reposição e causas combinadas. A prévia 12 inclui nove variantes com alertas temporizados. | [shift.test.mjs](../../tests/unit/shift.test.mjs) |
| [039 Terminal avançado](ADR-039-advanced-terminal.md) | Arquivos, sugestões e piloto de Deployment com diagrama e missões. Tab completa caminhos com espaços entre aspas. O [guia de jq e JSONPath](../guides/jq-jsonpath.md) acompanha o subconjunto simulado. | [terminal.spec.mjs](../../tests/e2e/terminal.spec.mjs) · [incidents.spec.mjs](../../tests/e2e/incidents.spec.mjs) |
| [040 Testes por impacto](ADR-040-selective-tests.md) | Grupos seletivos e duas partições disjuntas. A validação local usa dois processos no mesmo host. | [test-impact.test.mjs](../../tests/unit/test-impact.test.mjs) |
| [041 Chegada e prática](ADR-041-arrival-and-practice.md) | Lição antes do terminal, aba Praticar, primeira visita, aviso de erro e uma página por incidente. O efeito nas buscas ainda precisa ser medido. | [practice.js](../../js/practice.js) · [arrival.spec.mjs](../../tests/e2e/arrival.spec.mjs) |
| [042 Lição de JSONPath](ADR-042-jsonpath-lesson.md) | Um curso só, no módulo 03. Nas outras lições fica a consulta sobre o assunto. JSONPath igual ao do kubectl e JSON para 18 tipos de recurso. | [jsonpath.test.mjs](../../tests/unit/jsonpath.test.mjs) |
| [043 Provas práticas](ADR-043-practical-lab.md) | Provas de 2 horas para CKA, CKAD e CKS num cluster simulado, com 40 tarefas originais. A correção olha o estado do cluster. As respostas são comparadas com um Kubernetes real. |
| [044 O node, o Helm e o Kustomize](ADR-044-node-side-of-the-lab.md) | 17 tarefas novas: etcd, kubeadm, manifestos do control plane, auditoria, criptografia, Helm e Kustomize. O resultado conta na prontidão, e as páginas das certificações levam às tarefas. | [lab-host.test.mjs](../../tests/unit/lab-host.test.mjs) |
| [045 Conceitos e dificuldades](ADR-045-concepts-and-misconceptions.md) | Etapa 1 presente: três correções de conteúdo e de registro. As etapas 2 a 5 aguardam aprovação. | [recall.test.mjs](../../tests/unit/recall.test.mjs) · [lab.spec.mjs](../../tests/e2e/lab.spec.mjs) |
| [046 Compartilhamento](ADR-046-share-images.md) | Uma imagem por lição e idioma, botão Compartilhar e link que abre no passo. Falta conferir a prévia nos aplicativos depois de publicar. | [og-cards.mjs](../../scripts/og-cards.mjs) · [share-link.spec.mjs](../../tests/e2e/share-link.spec.mjs) |
| [047 O que falta da CKA](ADR-047-cka-gaps.md) | Bloco 1 presente: CoreDNS, volume que espera o Pod e divisão do node. A ADR-048 acrescenta leitura de CRD e HTTPRoute. Registro dinâmico de CRDs, CNI e Operators continuam em aberto. | [tasks.js](../../data/lab/tasks.js) · [lab.test.mjs](../../tests/unit/lab.test.mjs) |
| [048 Debates do laboratório](ADR-048-debates-laboratorio.md) | Critérios de avaliação, 64 tarefas, seis missões e nove pares de incidentes no terminal. | [oncall.js](../../js/lab/oncall.js) · [lab.test.mjs](../../tests/unit/lab.test.mjs) |
| [049 Observabilidade do plantão](ADR-049-observabilidade-plantao.md) | Fluxo HTTP, comparação por alerta e até 80 eventos por plantão. | [oncall.js](../../js/lab/oncall.js) · [lab.spec.mjs](../../tests/e2e/lab.spec.mjs) |
| [050 Recuperação parcial](ADR-050-recuperacao-parcial.md) | Primeira verificação com HTTP disponível e requisitos pendentes por alerta. | [Motor](../../js/lab/oncall.js) · [Testes](../../tests/e2e/lab.spec.mjs) |
| [051 Post-mortem interativo](ADR-051-post-mortem-plantao.md) | Revisão opcional por incidente com marcos preservados e análise das escolhas. | [Motor](../../js/lab/oncall.js) · [Interface](../../js/lab/ui.js) · [Testes](../../tests/e2e/lab.spec.mjs) |
| [052 Histórico de desempenho](ADR-052-historico-plantao.md) | Últimos 20 plantões completos, comparação por cenário e modo e reforço por causa. | [Motor](../../js/lab/oncall.js) · [Interface](../../js/lab/ui.js) · [Testes](../../tests/e2e/lab.spec.mjs) |
| [053 Treino adaptativo](ADR-053-treino-adaptativo.md) | Reforço, revisão espaçada e prática de causas menos frequentes. | [Motor](../../js/lab/oncall.js) · [Interface](../../js/lab/ui.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [054 Incidentes do plantão](ADR-054-incidentes-plantao.md) | 11 tipos de incidente, 121 pares ordenados e diagnóstico de falhas simultâneas no Service. | [Motor](../../js/lab/oncall.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [055 Central de operações SRE](ADR-055-central-operacoes-sre.md) | Topologia interativa, sondas por evento e investigação opcional. | [Motor](../../js/lab/oncall.js) · [Painel](../../js/lab/ui.js) · [Testes](../../tests/e2e/lab.spec.mjs) |
| [056 Revisão guiada](ADR-056-revisao-guiada.md) | Marcos, comparação por etapa e referências opcionais para os 11 tipos de incidente. | [Eventos disponíveis](../../js/lab/oncall.js) · [Controle existente](../../js/lab/ui.js) |
| [057 Plantão dinâmico](ADR-057-plantao-dinamico.md) | Cenário opcional com duas rodadas por alerta, carga progressiva e exceção temporária de rede. | [Motor](../../js/lab/oncall.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [058 Capacidade e HPA](ADR-058-capacidade-hpa.md) | Dimensionamento de CPU e memória em três fases de carga. | [Motor](../../js/lab/capacity.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [059 Comparação de capacidade no pico](ADR-059-comparacao-pico.md) | Relatório de entrada e conclusão do pico com simulação isolada. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [060 Estabilização do HPA](ADR-060-estabilizacao-hpa.md) | Demonstração opcional da redução de réplicas com relógio manual. | [Motor](../../js/lab/capacity.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [061 Velocidade de escala do HPA](ADR-061-velocidade-hpa.md) | Políticas por número de Pods e inversão de carga. | [Motor](../../js/lab/capacity.js) · [Testes](../../tests/unit/lab.test.mjs) |
| [062 Seleção de políticas no HPA](ADR-062-selecao-politicas-hpa.md) | Max, Min e Disabled com limites em Pods e percentual. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [063 HPA integrado](ADR-063-hpa-integrado.md) | Recomendação instantânea, estabilização e políticas de velocidade. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [064 Diagnóstico do HPA](ADR-064-diagnostico-hpa.md) | Três incidentes independentes no terminal. | [Motor](../../js/lab/capacity.js) · [Testes](../../tests/e2e/lab.spec.mjs) |
| [065 Contexto da hipótese no HPA](ADR-065-contexto-hipotese-hpa.md) | Momento da primeira resposta e resumo por incidente. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [066 Leituras do HPA na hipótese](ADR-066-evidencias-hipotese-hpa.md) | Revisão das três leituras por incidente. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [078 Módulos e timeouts do Semgrep](ADR-078-modulos-semgrep.md) | Divisão de idiomas, tarefas e telas com verificação de cobertura. | [Manifesto](../../js/script-parts.js) · [Semgrep](../../scripts/semgrep.py) |
| [077 Triagem do Semgrep Cloud](ADR-077-triagem-semgrep.md) | Renderização com DOM, filtros RE2 e inventário de recursos. | [Interface](../../js/ui.js) · [Terminal](../../js/lab/session.js) |
| [076 Segurança do CI](ADR-076-seguranca-ci.md) | CodeQL, Zizmor, Dependency Review e proteção da main. | [CI/CD](../../.github/workflows/ci-cd.yml) · [Dependabot](../../.github/workflows/dependabot-merge.yml) |
| [075 Memória fragmentada entre dois nós](ADR-075-fragmentacao-memoria.md) | Agendamento e folga por nó. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [074 E se o node-1 fosse maior?](ADR-074-memoria-adicional-no.md) | Aumento mínimo de memória alocável com requests fixos. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [073 Quanto cabe por Pod no pico?](ADR-073-memoria-por-pod.md) | Limite de agendamento nos planos com Pods pendentes. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [072 Memória e agendamento no pico](ADR-072-memoria-agendamento-hpa.md) | Dois requests de memória para comparar seis cenários. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [071 Reservas no pico do HPA](ADR-071-reservas-pico-hpa.md) | Dois planos por perfil no resumo da rodada variável. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [070 Request mínimo de CPU no HPA](ADR-070-request-minimo-hpa.md) | Comparação no mínimo e 1 mCPU abaixo. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [069 Previsão de réplicas do HPA](ADR-069-previsao-replicas-hpa.md) | Pico de referência isolado após a recuperação. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [068 Perfis variados do HPA](ADR-068-perfis-hpa.md) | Três perfis fora do histórico adaptativo. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
| [067 Reforço adaptativo do HPA](ADR-067-reforco-adaptativo-hpa.md) | Dois incidentes e histórico local opcional. | [Motor](../../js/lab/capacity.js) · [Interface](../../js/lab/ui.js) |
