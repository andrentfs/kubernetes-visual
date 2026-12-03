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
