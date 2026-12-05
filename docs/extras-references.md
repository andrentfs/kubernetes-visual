# Extras — referências (Istio e Cilium)

Consultado em **03/12/2026**. As lições da pasta "07. Extras" não fazem parte das provas CKA, CKAD ou CKS.
Versões documentadas na data da consulta: **Istio 1.32.1** e **Cilium 1.20.5**.

## Istio

| Fato usado na lição | Fonte oficial |
|---|---|
| Por padrão, o destino aceita texto puro e mTLS (`PERMISSIVE`); `STRICT` aceita só mTLS. `PeerAuthentication` (`security.istio.io/v1`) com `spec.mtls.mode: STRICT`, aplicado no namespace ou em `istio-system` para a malha toda | https://istio.io/latest/docs/tasks/security/authentication/mtls-migration/ |
| Modo sidecar: `kubectl label namespace default istio-injection=enabled`; a injeção acontece na criação do pod (é preciso recriar os pods) | https://istio.io/latest/docs/setup/additional-setup/sidecar-injection/ |
| Modo ambient: `kubectl label namespace default istio.io/dataplane-mode=ambient`; não precisa reiniciar; a comunicação passa a usar mTLS | https://istio.io/latest/docs/ambient/getting-started/secure-and-visualize/ |
| ztunnel: proxy por node, camada 4, mTLS, túnel HBONE; waypoint: proxy Envoy opcional para recursos de camada 7 | https://istio.io/latest/docs/ambient/overview/ |
| Ambient GA (estável) desde o Istio 1.24 | https://istio.io/blog/2024/ambient-reaches-ga/ |
| Gateway API: `gatewayClassName: istio`; cada `Gateway` cria um `Deployment` e um `Service` (`<gateway>-istio`); `HTTPRoute` com `parentRefs` e `backendRefs` | https://istio.io/latest/docs/tasks/traffic-management/ingress/gateway-api/ |

## Cilium

| Fato usado na lição | Fonte oficial |
|---|---|
| Segurança baseada na identidade do pod, derivada dos labels, e não no IP | https://docs.cilium.io/en/stable/security/network/identity/ |
| Substituição do kube-proxy por eBPF (`kubeProxyReplacement=true`) para ClusterIP, NodePort, LoadBalancer | https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/ |
| WireGuard: `encryption.enabled=true`, `encryption.type=wireguard`; criptografa pod a pod **entre nodes** (no mesmo node não); chaves por node, não por workload | https://docs.cilium.io/en/stable/security/network/encryption-wireguard/ |
| ztunnel no Cilium (**beta**): `encryption.type=ztunnel`; label de namespace `io.cilium/mtls-enabled=true`; mTLS entre pods inscritos, inclusive no mesmo node; só TCP; tráfego entre inscrito e não inscrito não é criptografado | https://docs.cilium.io/en/stable/security/network/encryption-ztunnel/ |
| A antiga "Mutual Authentication" do Cilium foi descontinuada (deprecated) na 1.20; o caminho de mTLS é o ztunnel | https://infoq.com/news/2026/10/cilium-120-kubernetes-networking (notas da 1.20) e https://docs.cilium.io/en/latest/network/servicemesh/mutual-authentication/mutual-authentication |
| Gateway API: `gatewayClassName: cilium`; precisa de `kubeProxyReplacement=true` e `gatewayAPI.enabled=true`; o tráfego passa por um Envoy por node | https://docs.cilium.io/en/stable/network/servicemesh/gateway-api/gateway-api/ |

## ADR-009: gRPC, JWT e criptografia no Cilium (05/12/2026)

| Fato usado na lição | Fonte oficial |
|---|---|
| O gRPC usa HTTP/2, que mantém uma conexão TCP longa e multiplexa as requisições; o balanceamento por conexão do Service não espalha a carga | https://kubernetes.io/blog/2018/11/07/grpc-load-balancing-on-kubernetes-without-tears/ |
| No ambient, o ztunnel trabalha só em camada 4; balanceamento HTTP por requisição e políticas L7 precisam de waypoint | https://istio.io/latest/docs/ambient/usage/waypoint/ |
| O Istio detecta HTTP/2 automaticamente; dá para declarar por nome de porta (`grpc`, `grpc-…`) ou `appProtocol`, que tem prioridade | https://istio.io/latest/docs/ops/configuration/traffic-management/protocol-selection/ |
| `RequestAuthentication`: pedido sem token é aceito sem identidade; token inválido é recusado (401); `issuer` e `jwksUri` | https://istio.io/latest/docs/reference/config/security/request_authentication/ e https://istio.io/latest/docs/tasks/security/authentication/jwt-route/ |
| Com `AuthorizationPolicy` exigindo `requestPrincipals`, pedido sem token recebe 403; válido recebe 200; o principal é `iss/sub` | https://istio.io/latest/docs/tasks/security/authorization/authz-jwt/ |
| No ambient, `RequestAuthentication` (Beta) precisa de waypoint, e política no waypoint só vale para o tráfego que passa por ele | https://istio.io/latest/docs/ambient/usage/l7-features/ |
| Cilium: modos IPsec, WireGuard e ztunnel (Beta); modo strict de entrada só com WireGuard; primeiros pacotes para endpoint novo podem sair sem cifra | https://docs.cilium.io/en/stable/security/network/encryption/ |
| IPsec: chave no Secret `cilium-ipsec-keys`, rotação manual com ID maior, chaves antiga e nova convivem por alguns minutos | https://docs.cilium.io/en/stable/security/network/encryption-ipsec/ |
| WireGuard: cada node gera o par e publica a chave pública no `CiliumNode`; a chave muda quando o node gera outra | https://docs.cilium.io/en/stable/security/network/encryption-wireguard/ |

## ADR-009: Entrega progressiva (05/12/2026)

| Fato usado na lição | Fonte oficial |
|---|---|
| Gateway API: `backendRefs[].weight` é proporcional (a soma é o denominador), o padrão é 1; 90 e 10 dão 90/10; `weight: 0` não recebe tráfego; uma regra com `matches[].headers[]` manda só quem tem o cabeçalho para a v2, e o resto cai na regra padrão | https://gateway-api.sigs.k8s.io/guides/traffic-splitting/ |
| Limites do Deployment comum: pouco controle da velocidade, sem controle do fluxo de tráfego, readiness não serve para checagens mais profundas, sem métricas externas, para mas não aborta e volta sozinho | https://argo-rollouts.readthedocs.io/en/stable/ |
| Argo Rollouts: CRD `Rollout` com o mesmo pod template do Deployment; migrar trocando `kind` ou com `workloadRef` apontando para o Deployment (`scaleDown`: never, onsuccess, progressively) | https://argo-rollouts.readthedocs.io/en/stable/migrating/ |
| Sem roteador de tráfego, o peso é aproximado pelo número de réplicas (réplicas do canary = `setWeight` × total) | https://argo-rollouts.readthedocs.io/en/stable/features/traffic-management/ |
| Roteadores do Argo Rollouts: ALB, Ambassador, APISIX, Google Cloud, Gateway API (plugin), Istio, Kong, NGINX, SMI, Traefik; roteadores novos só entram como plugin | https://argo-rollouts.readthedocs.io/en/stable/features/traffic-management/ |
| `AnalysisTemplate` e `AnalysisRun` (Successful, Failed, Inconclusive); `successCondition`, `failureLimit`; análise em segundo plano ou como passo; falha aborta, volta o peso do canary a zero e marca o Rollout como `Degraded`; Inconclusive pausa | https://argo-rollouts.readthedocs.io/en/stable/features/analysis/ |
| Blue/green: `activeService` (obrigatório), `previewService`, `autoPromotionEnabled` (padrão true), `scaleDownDelaySeconds` (padrão 30), `prePromotionAnalysis` | https://argo-rollouts.readthedocs.io/en/stable/features/bluegreen/ |
| Flagger: operador de entrega progressiva, projeto graduado da CNCF na família Flux; canary, A/B e blue/green com espelhamento; Istio, Linkerd, Kuma, Gateway API e vários ingress; Prometheus, Datadog, New Relic e outros | https://docs.flagger.app/ |
| Flagger: `Canary` com `targetRef` para um Deployment existente; cria `<nome>-primary` e os Services `-primary` e `-canary`; `interval`, `stepWeight`, `maxWeight`, `threshold`; ao atingir o limite de falhas, volta atrás | https://docs.flagger.app/usage/how-it-works |
| Kayenta: análise automática de canary aberta pelo Google e pela Netflix em 2018, integrada ao Spinnaker | https://cloud.google.com/blog/products/gcp/introducing-kayenta-an-open-automated-canary-analysis-tool-from-google-and-netflix |
| Kargo (Akuity, Apache 2.0): Warehouse, Freight, Stage, Promotion; o Kargo promove e o Argo CD faz o deploy | https://github.com/akuity/kargo e https://docs.kargo.io/user-guide/core-concepts/ |
| Kargo: verificação opcional de um Stage com `AnalysisTemplate` (as do Argo Rollouts), que gera um `AnalysisRun`; com sucesso, o Freight fica verificado e pode seguir | https://docs.kargo.io/user-guide/how-to-guides/verification |
| Passos de promoção do Kargo incluem `git-clone`, `kustomize-set-image`, `git-commit`, `git-push`, `git-open-pr`, `wait-for-approval` e `argocd-update` | https://docs.kargo.io/user-guide/reference-docs/promotion-steps/ |

## ADR-009: DevSecOps além da prova (05/12/2026)

| Fato usado na lição | Fonte oficial |
|---|---|
| OWASP Kubernetes Top Ten: edição atual 2025 (K01 configurações inseguras de workload, K02 autorização permissiva demais, K03 falhas na gestão de Secrets, K04 falta de políticas no cluster, K05 falta de segmentação de rede, K06 componentes expostos demais, K07 componentes do cluster mal configurados e vulneráveis, K08 movimento lateral do cluster para a nuvem, K09 autenticação quebrada, K10 log e monitoramento insuficientes); há também a edição 2022; projeto em incubação; documento sob CC BY-NC-SA 4.0 (a lição só cita os nomes e resume) | https://kubernetes-top10.owasp.org/ |
| Syft (Anchore, Apache 2.0): gera SBOM de imagem ou pasta; `syft <imagem> -o cyclonedx-json`; formatos CycloneDX, SPDX e Syft JSON | https://github.com/anchore/syft |
| Grype (Anchore, Apache 2.0): procura vulnerabilidades em imagem, pasta ou SBOM; `grype sbom:./sbom.json` | https://github.com/anchore/grype |
| Harbor: projeto graduado da CNCF (15/06/2020); Trivy é o scanner padrão (instalado com `--with-trivy`); outros scanners podem ser ligados | https://www.cncf.io/projects/harbor/ e https://goharbor.io/docs/main/administration/vulnerability-scanning/ |
| Harbor, por projeto: “Automatically scan images on push”; “Prevent vulnerable images from running”: imagens com severidade igual ou maior que a escolhida não podem ser baixadas (pull) | https://goharbor.io/docs/main/working-with-projects/project-configuration/ |
| ZAP: desde 24/09/2024 “ZAP by Checkmarx”, continua open source (Apache 2.0) e sob controle do ZAP Core Team | https://www.zaproxy.org/blog/2024-09-24-zap-has-joined-forces-with-checkmarx/ |
| ZAP baseline: spider por cerca de 1 minuto, só scan passivo, sem ataques; `docker run -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t <url>`; saída 0 = ok, 1 = FAIL, 2 = WARN sem FAIL, 3 = outro erro | https://www.zaproxy.org/docs/docker/baseline-scan/ |
| ZAP full scan: depois do spider roda o scan ativo, que faz ataques de verdade e pode demorar | https://www.zaproxy.org/docs/docker/full-scan/ |
| Kubescape: CNCF desde 13/12/2022, Incubating desde 13/01/2025; Apache 2.0 | https://www.cncf.io/projects/kubescape/ e https://github.com/kubescape/kubescape |
| Kubescape: `kubescape scan` (cluster atual), `kubescape scan deployment.yaml`, `kubescape scan framework nsa` / `mitre`, `kubescape scan image`, `--compliance-threshold 80` sai com código 1 abaixo do limite; operador com scan contínuo, vulnerabilidades, detecção em tempo de execução com eBPF e geração de NetworkPolicy | https://kubescape.io/docs/ e https://github.com/kubescape/kubescape |
| Frameworks do Kubescape: NSA-CISA, CIS Kubernetes Benchmark, CIS EKS, CIS AKS, MITRE ATT&CK para Kubernetes | https://kubescape.io/docs/frameworks-and-controls/frameworks/ |

## GitOps, Flux e Argo CD

Consultado em **03/12/2026**. Versões na data: **Flux v2.10** (documentação) e **Argo CD 3.x** (documentação "stable").

| Fato usado na lição | Fonte oficial |
|---|---|
| Os 4 princípios do GitOps: declarativo; versionado e imutável; puxado automaticamente; reconciliado continuamente | https://opengitops.dev/ |
| Controllers do Flux: source (Git, OCI, Helm, buckets), kustomize (aplica Kustomizations), helm (HelmRelease), notification (alertas e receivers), image automation | https://fluxcd.io/flux/components/ |
| `flux bootstrap github --owner --repository --branch --path --personal`; `GitRepository` (`source.toolkit.fluxcd.io/v1`, `interval`, `url`, `ref.branch`); `Kustomization` (`kustomize.toolkit.fluxcd.io/v1`, `interval`, `path`, `prune`, `sourceRef`); mudanças no Git chegam ao cluster, manifest apagado sai do cluster, `kubectl edit` é desfeito | https://fluxcd.io/flux/get-started/ |
| `spec.interval` = de quanto em quanto tempo reconcilia; `spec.prune` = coleta de lixo; a cada intervalo um dry-run server-side detecta e corrige drift | https://fluxcd.io/flux/components/kustomize/kustomizations/ |
| Application (CRD), estado alvo (Git) x estado vivo, sync status, health, refresh, sync | https://argo-cd.readthedocs.io/en/stable/core_concepts/ |
| `syncPolicy.automated` com `prune` e `selfHeal`, os dois **desligados por padrão**; refresh a cada 120 s + até 60 s de jitter (`timeout.reconciliation`) | https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/ |
| App of apps: uma Application que só contém outras Applications (aponta para um diretório com os manifests das filhas); o projeto recomenda ApplicationSet para fazer o bootstrap de clusters | https://argo-cd.readthedocs.io/en/stable/operator-manual/cluster-bootstrapping/ |

## Revisão para especialistas (03/12/2026)

### Istio (docs 1.32.1)

| Fato | Fonte |
|---|---|
| Injeção por *mutating admission webhook* na criação do pod; container `istio-proxy` | https://istio.io/latest/docs/setup/additional-setup/sidecar-injection/ |
| `istio-init` precisa de `NET_ADMIN`/`NET_RAW` para o redirecionamento por iptables; o Istio CNI faz o mesmo sem privilégio no pod; portas 15001 (saída), 15006 (entrada), 15008 (HBONE), 15090 (Prometheus) | https://istio.io/latest/docs/ops/deployment/application-requirements/ |
| istiod: descoberta de serviços, configuração e certificados (CA); Envoy recebe certificado e chave do istio-agent via SDS; o agente renova antes de expirar | https://istio.io/latest/docs/ops/deployment/architecture/ e https://istio.io/latest/docs/concepts/security/ |
| Identidade = ServiceAccount; principal no formato `<trust-domain>/ns/<ns>/sa/<sa>`; no certificado, URI SAN `spiffe://<trust-domain>/ns/<ns>/sa/<sa>` | https://istio.io/latest/docs/reference/config/security/authorization-policy/ e https://istio.io/v1.3/docs/concepts/security/#istio-security-vs-spiffe |
| Entre dois proxies, o tráfego é promovido a mTLS automaticamente; PERMISSIVE aceita texto puro e mTLS | https://istio.io/latest/docs/concepts/security/ |
| AuthorizationPolicy: ações ALLOW, DENY, CUSTOM; avaliação CUSTOM → DENY → ALLOW; sem política, tudo é permitido; com pelo menos um ALLOW aplicado, o resto é negado; `principals` exige mTLS | https://istio.io/latest/docs/concepts/security/ e https://istio.io/latest/docs/reference/config/security/authorization-policy/ |
| HTTP negado: "RBAC: access denied"; TCP negado: conexão rejeitada | https://istio.io/latest/docs/tasks/security/authorization/authz-http/ e https://istio.io/latest/docs/tasks/security/authorization/authz-tcp/ |
| Métricas padrão: `istio_requests_total`, `istio_request_duration_milliseconds`, `istio_tcp_sent_bytes_total`… | https://istio.io/latest/docs/reference/config/metrics/ |
| Tracing: o app precisa repassar headers (`traceparent`, `tracestate`, `x-request-id`, B3) para os spans virarem um trace | https://istio.io/latest/docs/tasks/observability/distributed-tracing/overview/ |
| Ambient: o istio-cni cria regras dentro do netns do pod e o ztunnel escuta ali (15001/15006/15008) | https://istio.io/latest/docs/ambient/architecture/traffic-redirection/ |
| HBONE: HTTP CONNECT + mTLS + HTTP/2, porta 15008; cada túnel tem identidade de origem e destino | https://istio.io/latest/docs/ambient/architecture/hbone/ |
| Waypoint: `istioctl waypoint apply -n default --enroll-namespace` → label `istio.io/use-waypoint=waypoint`; ztunnel só L4 | https://istio.io/latest/docs/ambient/usage/waypoint/ |
| Política no ztunnel: só atributos L4 (principals, namespaces, ipBlocks, ports). ALLOW com atributo L7 → o ztunnel nega; DENY só com L7 → **não bloqueia nada**. Para L7, ligar a política ao waypoint (`targetRefs`) | https://istio.io/latest/docs/ambient/usage/l4-policy/ e https://istio.io/latest/docs/reference/config/security/authorization-policy/ |

### eBPF, kube-proxy e Cilium (docs 1.20.5)

| Fato | Fonte |
|---|---|
| eBPF: programas em sandbox no kernel, presos a ganchos; verificador garante término, sem memória fora dos limites nem variável não inicializada; JIT; helpers estáveis; mapas acessíveis pelo programa e pelo espaço de usuário | https://ebpf.io/what-is-ebpf/ |
| kube-proxy em 1.37: iptables é o padrão; nftables GA desde 1.33 (verdict maps); IPVS descontinuado em 1.35, com remoção agendada; no iptables, o primeiro pacote de cada conexão percorre as regras de Service | https://kubernetes.io/fr/docs/reference/networking/virtual-ips/ , https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/ , https://kubernetes.io/blog/2026/11/16/ipvs-removal/ |
| Ganchos do Cilium: XDP (no driver, o mais cedo possível), tc ingress/egress (políticas L3/L4 e redirecionamento), socket operations e send/recv (cgroup) | https://docs.cilium.io/en/stable/network/ebpf/intro/ |
| Mapas do Cilium: conntrack, NAT, load balancer (Services), política por endpoint (identidade+porta+protocolo), ipcache (IP → identidade) | https://docs.cilium.io/en/stable/network/ebpf/maps/ |
| Socket LB: no `connect()`/`sendmsg()` o IP do Service vira o do backend; sem NAT por pacote; bypass `socketLB.hostNamespaceOnly=true` (ex.: sidecar do Istio); aceleração XDP de NodePort/LoadBalancer com `loadBalancer.acceleration=native` | https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/ |
| Identidades numéricas: 256–65535 locais ao cluster; identidades limitadas a 24 bits para caber no VXLAN/Geneve | https://docs.cilium.io/en/stable/internals/security-identities/ |
| L7: Envoy como proxy do node para políticas HTTP; negado em L7 → 403 "Access denied"; negado em L3/L4 → pacote descartado (a conexão expira) | https://docs.cilium.io/en/stable/security/network/proxy/envoy/ e https://docs.cilium.io/en/stable/gettingstarted/demo/ |
| Hubble: servidor no agente, Relay para o cluster, CLI e UI (mapa de dependências); `hubble observe --verdict DROPPED` mostra "Policy denied" | https://docs.cilium.io/en/stable/observability/hubble/ e https://docs.cilium.io/en/stable/observability/hubble/hubble-cli/ |
