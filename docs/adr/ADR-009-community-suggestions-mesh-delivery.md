# ADR-009: Sugestões da comunidade: gRPC, JWT e entrega progressiva

- **Status local em 14/12/2026** · Etapas A a E e [changelog](../../CHANGELOG.md) presentes. A resposta à comunidade cabe ao autor.
- **Data:** 04/12/2026
- **Decide:** André Luiz
- **Origem:** comentário de Joaquin Menchaca (Senior DevOps Lead) no post do LinkedIn sobre as lições Extras, em 04/12/2026
- **Relacionados:** lições `istio`, `cilium` e `gitops` (módulo 07, Extras); [ADR-008](ADR-008-retrieval-and-spaced-review.md) (perguntas e revisão)

## Contexto

As lições Extras de Istio, Cilium e GitOps saíram a pedido da comunidade. No comentário, o Joaquin listou o que, para ele, completa o assunto:

1. Criptografia em camada 4 no Cilium com IPsec ou WireGuard.
2. Service mesh com 1 proxy por node em vez de sidecar por pod.
3. O kube-proxy com gRPC (HTTP/2): sem um proxy de camada 7, o tráfego pode ficar desbalanceado.
4. Além do mTLS, autenticação com JWT.
5. Divisão de tráfego no mesh para liberar uma funcionalidade por região e para blue/green.
6. Entrega progressiva como no Spinnaker (canary com análise automática, o Kayenta) e promoção de artefatos entre ambientes (teste → stage → prod), hoje feita, por exemplo, com o Kargo, da Akuity.

### O que já existe

| Sugestão | Situação no site |
| --- | --- |
| 1. IPsec/WireGuard | Coberto em parte. O passo “WireGuard” da lição do Cilium explica o WireGuard; o IPsec só aparece na tabela Cilium × Istio |
| 2. 1 proxy por node | Coberto: modo ambient (ztunnel por node) na lição do Istio e Envoy por node na lição do Cilium |
| 3. gRPC/HTTP/2 | **Não coberto** |
| 4. JWT | **Não coberto** |
| 5. Divisão de tráfego | **Não coberto.** O resumo da lição de rollout só cita canary e blue/green numa frase |
| 6. Entrega progressiva e promoção | **Não coberto.** A lição de GitOps para no sync do Argo CD e do Flux |

## Decisão (proposta)

São quatro entregas, nesta ordem. Toda afirmação será conferida na documentação oficial antes de escrever, com a data da consulta, como nas outras lições Extras. A lista “a conferir” abaixo é o ponto de partida dessa pesquisa, não uma fonte.

### A. Istio: passo novo “gRPC” (balanceamento por requisição)

**Ideia:** o kube-proxy decide o destino **por conexão**. O gRPC usa HTTP/2 e mantém uma conexão longa por onde passam muitas requisições, então um único cliente pode mandar quase tudo para o mesmo pod. Um proxy de camada 7 (sidecar, waypoint) decide **por requisição** e espalha a carga.

**Diagrama:** um cliente gRPC e 3 pods da API. Sem mesh, uma conexão grossa vai para um pod só (medidor de CPU no vermelho) e os outros ficam ociosos. Com o proxy, as requisições se espalham.

**Previsão (ADR-008):** “3 pods, 1 cliente gRPC, sem mesh: como fica a carga?”. A maioria das pessoas espera uma divisão igual.

**Conferido em 04/12/2026:**
- O balanceamento do Service é por conexão. O gRPC usa HTTP/2, que mantém uma conexão TCP longa e multiplexa todas as requisições nela, então o balanceamento por conexão deixa de funcionar ([blog do Kubernetes, 2018](https://kubernetes.io/blog/2018/11/07/grpc-load-balancing-on-kubernetes-without-tears/)).
- No ambient, o ztunnel só processa camada 4. Balanceamento HTTP por requisição é recurso de waypoint ([Istio: waypoints](https://istio.io/latest/docs/ambient/usage/waypoint/)). No modo sidecar, o próprio Envoy do pod faz isso.

**Consequência para o texto:** no ambient sem waypoint, o gRPC continua desbalanceado. O passo mostra isso como pegadinha.

### B. Istio: passo novo “JWT” (quem é o usuário)

**Ideia:** o mTLS prova qual **serviço** está chamando. O JWT prova qual **usuário final** fez o pedido. A `RequestAuthentication` valida o token (emissor e chaves), e a `AuthorizationPolicy` com `requestPrincipals` exige um token válido.

**Diagrama:** um usuário com token chega pelo Gateway e passa; um sem token recebe recusa.

**Previsão:** “uma RequestAuthentication sozinha recusa pedidos sem token?”. Resposta conferida: **não**.

**Conferido em 04/12/2026** ([RequestAuthentication](https://istio.io/latest/docs/reference/config/security/request_authentication/), [recursos L7 no ambient](https://istio.io/latest/docs/ambient/usage/l7-features/)):
- Pedido **sem token** é aceito, só que sem identidade autenticada. Pedido com **token inválido** é recusado.
- Para exigir o token: uma `AuthorizationPolicy` com `requestPrincipals: ["*"]`. Ou `presence: REQUIRED` na regra JWT, que recusa com 401.
- Campos: `issuer` (precisa bater com o `iss` do token) e `jwksUri` (chaves públicas; pode vir do OpenID Discovery).
- No ambient, `RequestAuthentication` está em Beta e precisa de waypoint. Política presa ao waypoint só vale para o tráfego que passa por ele.

**Mudança no plano:** em vez de um passo novo, o JWT entra no passo que já existe “Entrando pelo gateway”, que vira “Gateway e JWT”. Assim a lição do Istio vai de 15 para 16 passos (só o gRPC é passo novo). Em 04/12/2026, o teste da barra de passos falhou quando a lição de config ganhou um passo e tinha um nome longo; com 17 passos o Istio correria o mesmo risco em 1280 px. Os nomes novos serão curtos (“gRPC”, “Gateway e JWT”), e o teste confere.

### C. Cilium: IPsec explícito no passo de criptografia

**Ideia:** deixar claro que existem os dois modos de criptografia transparente (IPsec e WireGuard) e o que muda entre eles, sem criar um passo novo. É o menor dos quatro itens.

**Conferido em 04/12/2026** ([Cilium: transparent encryption](https://docs.cilium.io/en/stable/security/network/encryption/), [IPsec](https://docs.cilium.io/en/stable/security/network/encryption-ipsec/)):
- Três modos: IPsec, WireGuard e ztunnel (Beta).
- IPsec: a chave fica no Secret `cilium-ipsec-keys` e a rotação é manual (chave nova com ID maior; as duas convivem por alguns minutos). WireGuard: o modo “strict” de entrada só existe com WireGuard.
- Limitação comum: os primeiros pacotes para um endpoint recém-descoberto podem sair sem cifra, até o Cilium saber onde ele está.

**Texto:** uma tabela IPsec × WireGuard no passo “WireGuard”, que passa a se chamar “Criptografia”.

### D. Lição nova nos Extras: “Entrega progressiva”

Cerca de 12 passos, no formato das outras lições (diagrama, texto PT/EN, perguntas do ADR-008):

1. **O problema:** um rollout comum troca todos os pods, e todo mundo recebe a versão nova ao mesmo tempo (liga com o “Travou” da lição de rollout).
2. **Divisão por peso com a Gateway API:** um `HTTPRoute` com dois `backendRefs` e `weight` (90/10). Funciona com o Istio e com o Cilium, que já aparecem nas lições.
3. **Canary:** 5%, depois 25%, depois 100%, olhando métricas a cada degrau.
4. **Blue/green:** duas cópias completas e a troca de uma vez; voltar atrás é trocar de novo.
5. **Rotear por cabeçalho ou região:** liberar a versão nova só para um grupo (`matches` por header). É o caso de “feature por região” do comentário.
6. **Análise automática:** a decisão de avançar ou voltar sai das métricas (taxa de erro, latência), não de alguém olhando o gráfico. Contexto histórico: Spinnaker + Kayenta.
7. **Argo Rollouts e Flagger:** o que cada um automatiza em cima do Kubernetes.
8. **Trade-off:** canary × blue/green × rolling update (custo, risco, tempo para voltar).
9. **Promoção entre ambientes:** teste → stage → prod, com a mesma imagem testada subindo de ambiente.
10. **Kargo:** promoção como um passo do GitOps, ligado ao Argo CD da lição anterior.
11. **Juntando tudo:** Git → Argo CD → canary com análise → promoção.
12. **Resumo.**

**Selos de prova:** KCNA “Cloud Native Application Delivery · Application Delivery” (16%), conferido no currículo em 04/12/2026, que lista o subtema só pelo nome. A lição fica no módulo 07 com a etiqueta “fora da CKA, CKAD e CKS”.

**Conferido em 04/12/2026:**
- **Gateway API** ([traffic splitting](https://gateway-api.sigs.k8s.io/guides/traffic-splitting/)): `backendRefs[].weight` é proporcional (90 e 10 dão 90/10; o padrão é 1). Uma regra com `matches[].headers[]` manda só quem tem o cabeçalho para a versão nova, e a regra sem `matches` fica com o resto.
- **Argo Rollouts** ([docs](https://argo-rollouts.readthedocs.io/en/stable/)): CRDs e controller com estratégias BlueGreen (serviço de preview e ativo) e Canary (degraus de peso com pausas). A análise pode liberar ou fazer rollback, com métricas de Prometheus, Datadog, Kayenta e outros. Traffic routers nativos: NGINX, ALB, APISIX, Istio, Linkerd e SMI. Gateway API entra por plugin ([argoproj-labs](https://rollouts-plugin-trafficrouter-gatewayapi.readthedocs.io/)), e o modo de plugin ainda é alfa.
- **Flagger** ([docs](https://docs.flagger.app/)): operador de entrega progressiva graduado na CNCF, da família Flux. Faz canary, A/B testing e blue/green com espelhamento, usando mesh (Istio, Linkerd), Gateway API ou ingress, e métricas de Prometheus e outros.
- **Kargo** ([conceitos](https://docs.kargo.io/user-guide/core-concepts/)), da Akuity: Warehouse (vigia os repositórios e empacota artefatos novos), Freight (o pacote de versões que viaja junto), Stage (um ambiente ou alvo) e Promotion (mudar o estado desejado de um Stage). O Kargo promove; o Argo CD faz o deploy.

**Ainda a conferir na hora de escrever:** a situação atual do Spinnaker e do Kayenta (só contexto histórico), a licença do Kargo e as versões de cada projeto.

### E. Lição nova nos Extras: “DevSecOps além da prova” (pedido do André em 05/12/2026)

O conteúdo das provas já está coberto (`docs/exam-coverage.md`: KCNA 13/13, KCSA 42/42). Esta lição é um **plus de segurança**, só com ferramentas gratuitas e open source, marcada “fora da CKA, CKAD e CKS” como as outras Extras. O Trivy continua como scanner principal nas lições do curso.

Primeira lista (pesquisa inicial em 05/12/2026; conferir de novo, com versão e data, antes de escrever):

| Ferramenta | O que mostra | Situação conferida |
| --- | --- | --- |
| Kubescape | Postura de segurança do cluster: configurações erradas, conformidade (vários frameworks), vulnerabilidades e ameaças em execução | CNCF Incubating desde 13/01/2025 |
| Syft + Grype (+ Grant) | O Syft gera o SBOM; o Grype procura vulnerabilidades nele; o Grant confere licenças. Alternativa ao Trivy | Open source da Anchore (Apache 2.0) |
| Harbor | Registry privado com scanner embutido (Trivy por padrão), políticas, RBAC e SBOM | CNCF Graduated desde 15/06/2020 |
| ZAP (antes OWASP ZAP) | DAST: testa o app **rodando**, de fora, como um atacante faria (scan passivo e ativo), num ambiente de teste no pipeline | Open source (Apache 2.0); desde 24/09/2024 se chama “ZAP by Checkmarx”, com o time principal na Checkmarx |
| OWASP Kubernetes Top Ten | Não é ferramenta: lista priorizada dos 10 riscos de Kubernetes (K01 configurações inseguras, K02 cadeia de suprimentos, K03 RBAC permissivo…). Serve de roteiro da lição | Projeto OWASP em incubação; texto sob CC BY-NC-SA 4.0: citar e resumir, não copiar. **Conferido em 05/12/2026: a edição atual é a de 2025** (a 2022 continua no site); a lição usa a de 2025 |

Ideia de roteiro (cerca de 12 passos): o pipeline DevSecOps do commit ao pod, com os riscos do OWASP Kubernetes Top Ten como mapa → Syft gera o SBOM → Grype e Trivy escaneiam (mesma imagem, dois scanners) → Harbor barra imagem vulnerável no push → ZAP testa o app rodando num namespace de teste (DAST: o que o scanner de imagem não vê, como cabeçalhos e falhas da aplicação) → Kubescape mede a postura do cluster → comparação com o kube-bench → SAST × SCA × DAST × postura: quem acha o quê → trade-off (ruído de alertas, falso positivo, DAST só em ambiente de teste) → resumo. Diagrama no cenário da loja.

## Opções consideradas

| Opção | Prós | Contras |
| --- | --- | --- |
| **1. Tudo como passos novos nas lições atuais** | Rápido; não cria lição nova | A lição do Istio passaria de 20 passos; entrega progressiva não é assunto de mesh nem de GitOps sozinhos |
| **2. A e B no Istio, C no Cilium, D como lição nova (proposta)** | Cada lição fica com um tema só; a entrega progressiva ganha o espaço que merece e liga rollout, mesh e GitOps | Uma lição a mais para manter |
| **3. Só responder no LinkedIn** | Sem trabalho | Perde conteúdo que a comunidade pediu e que diferencia o site |

## Consequências

- **Fica mais fácil:** o curso passa a cobrir o caminho completo de entrega (rollout → mesh → GitOps → entrega progressiva).
- **Fica mais difícil:** a lição do Istio cresce para 17 passos. Se a barra de passos apertar, ela passa a usar a regra global de duas linhas, que já existe.
- **Cuidado:** os projetos citados (Argo Rollouts, Flagger, Kargo) mudam rápido. Cada um entra com a versão e a data da consulta em `docs/extras-references.md`.

## Plano detalhado (04/12/2026)

| Etapa | O que entra | Tamanho | Perguntas (ADR-008) |
| --- | --- | --- | --- |
| 1. Fontes | Registrar tudo acima em `docs/extras-references.md`, com data e versão | pequeno | — |
| 2. Istio | Passo novo **gRPC** (conexão × requisição, com medidores de CPU); passo “Entrando pelo gateway” vira **Gateway e JWT** | 15 → 16 passos | +1 previsão (“como fica a carga do gRPC?”), +1 previsão (“RequestAuthentication sozinha recusa?”), +2 de “Confira” |
| 3. Cilium | Passo “WireGuard” vira **Criptografia**, com tabela IPsec × WireGuard e a limitação dos primeiros pacotes | 13 passos (igual) | +1 de “Confira” |
| 4. Lição **Entrega progressiva** (`entrega`) | Os 12 passos da seção D, no módulo 07, depois de GitOps | 12 passos | 2 previsões, 2 “aponte”, 5 “Confira”, selo KCNA |
| 5. Revisão | Testes (unitários, i18n, E2E, sobreposição), capturas e as fontes. **Mostrar ao André antes de publicar** | — | — |
| 5b. Lição **DevSecOps além da prova** (item E) | Kubescape, Syft + Grype, Harbor, ZAP, OWASP Kubernetes Top Ten, no módulo 07 | ~12 passos | 2 previsões, 1–2 “aponte”, 5 “Confira”, sem selo de prova |
| 6. Publicação | CHANGELOG, mapa de cobertura, push com OK | — | — |
| 7. LinkedIn | Rascunho de resposta ao Joaquin, para o André aprovar | — | — |

**Diagrama da lição nova:** reaproveita o cenário da loja (Gateway, api v1 em azul e v2 em verde, medidores de erro) e o Argo CD da lição de GitOps, para a pessoa reconhecer as peças.

**Riscos:** Argo Rollouts, Flagger e Kargo mudam rápido. O texto fica nos conceitos (degraus, análise, promoção) e cita comandos e campos só quando estiverem na documentação oficial da versão consultada.

## Plano (quando for retomado)

1. [x] Pesquisa e conferência das fontes, registradas em `docs/extras-references.md`: A, B, C, D e E feitos em 05/12/2026.
2. [x] A e B (passos no Istio) + C (Cilium), com perguntas do ADR-008, testes e capturas (05/12/2026). **Mostrado ao André antes de publicar.**
3. [x] D (lição “Entrega progressiva”, 12 passos), com perguntas, testes e capturas (05/12/2026). **Mostrar ao André.** Conferido na escrita: sem roteador de tráfego, o Argo Rollouts aproxima o peso pelo número de réplicas; no blue/green, a cópia antiga é desligada 30 s depois da troca por padrão; o Flagger usa `targetRef` e cria o `-primary`; a verificação do Kargo usa `AnalysisTemplate` do Argo Rollouts.
4. [~] E (lição “DevSecOps além da prova”, 12 passos), com perguntas, testes e capturas (05/12/2026). **Mostrar ao André.**
5. [ ] CHANGELOG e publicação, só com autorização.
6. [ ] Resposta ao Joaquin no LinkedIn contando o que entrou (rascunho para o André aprovar).
