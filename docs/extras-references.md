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
