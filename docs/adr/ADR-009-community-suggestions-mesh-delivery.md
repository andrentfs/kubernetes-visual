# ADR-009: Sugestões da comunidade: gRPC, JWT e entrega progressiva

- **Status:** proposto (backlog; só planejamento, nada implementado). Retomar depois de terminar o [ADR-008](ADR-008-retrieval-and-spaced-review.md).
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

**A conferir:** documentação de balanceamento do Envoy/Istio para HTTP/2; o comportamento do kube-proxy, que balanceia conexões e não requisições; e se no ambient o balanceamento por requisição exige waypoint, já que o ztunnel trabalha em camada 4.

### B. Istio: passo novo “JWT” (quem é o usuário)

**Ideia:** o mTLS prova qual **serviço** está chamando. O JWT prova qual **usuário final** fez o pedido. A `RequestAuthentication` valida o token (emissor e chaves), e a `AuthorizationPolicy` com `requestPrincipals` exige um token válido.

**Diagrama:** um usuário com token chega pelo Gateway e passa; um sem token recebe recusa.

**Previsão:** “uma RequestAuthentication sozinha recusa pedidos sem token?”. É uma pegadinha conhecida, mas o comportamento exato vai ser **conferido na documentação** antes de virar pergunta.

**A conferir:** os campos da `RequestAuthentication` (`issuer`, `jwksUri`), o formato de `requestPrincipals`, o código de resposta para token inválido e para token ausente, e onde a regra é aplicada no ambient (waypoint).

### C. Cilium: IPsec explícito no passo de criptografia

**Ideia:** deixar claro que existem os dois modos de criptografia transparente (IPsec e WireGuard) e o que muda entre eles, sem criar um passo novo. É o menor dos quatro itens.

**A conferir:** a página de criptografia transparente do Cilium (modos, gerenciamento de chaves, limitações).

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

**Selos de prova:** só onde o currículo oficial cobrir (por exemplo, KCNA “Cloud Native Application Delivery”, se o tema estiver lá na data da consulta). O que não cair na prova fica marcado como “fora da prova”, como as outras lições Extras.

**A conferir:** Gateway API (`HTTPRoute`: `weight`, `matches`), documentação oficial do Argo Rollouts e do Flagger (estratégias, análise), documentação do Kargo (estágios, promoção), situação atual do Spinnaker/Kayenta (só como contexto histórico) e o currículo da KCNA.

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

## Plano (quando for retomado)

1. [ ] Pesquisa e conferência das fontes de A–D, registradas em `docs/extras-references.md`.
2. [ ] A e B (passos no Istio) + C (Cilium), com perguntas do ADR-008, testes e capturas. **Mostrar ao André.**
3. [ ] D (lição “Entrega progressiva”), com perguntas, testes e capturas. **Mostrar ao André.**
4. [ ] CHANGELOG e publicação, só com autorização.
5. [ ] Resposta ao Joaquin no LinkedIn contando o que entrou (rascunho para o André aprovar).
