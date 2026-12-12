# Caminho da requisição

Abra **Seguir pacote** nas lições de Service, rede do cluster, NetworkPolicy ou Cilium. O link direto é `#sim/packet`. A lição de NetworkPolicy começa com um bloqueio de entrada. A de Cilium começa com balanceamento no socket.

Escolha **Enviar** para reproduzir a conexão ou **Avançar** para examinar uma etapa por vez. Use ← e → para voltar e avançar, R para reiniciar ou selecione uma linha do histórico. Alterar um parâmetro prepara uma nova conexão. A troca de idioma preserva a configuração e a etapa.

## Experimentos

1. Mantenha **Pod → ClusterIP**, **Outro node** e **iptables**. Compare os endereços nas duas primeiras etapas. Em qual delas aparece a porta 8080? Confira qual IP o cliente observa na resposta.
2. Troque para **Mesmo node**. Veja qual trecho desaparece. Depois escolha **Próprio pod**. O exemplo de hairpin com iptables mascara a origem para a conexão retornar pela ponte.
3. Volte para **Outro node**. Compare **Bloquear saída** e **Bloquear entrada**. Observe se a requisição chegou ao segundo node e se o endpoint já tinha sido escolhido. Em **Sem pods prontos**, observe o que mudou no EndpointSlice.
4. Selecione **Cilium · eBPF**. A aplicação pede o endereço do Service. Neste perfil o socket conecta diretamente ao IP do pod escolhido.
5. Compare **Ingress** e **Gateway API**. O que muda na configuração do proxy? Encontre no histórico a segunda conexão, com outra origem e outra porta.
6. Selecione **MetalLB · L2**. Compare o endereço de origem do cliente externo com o endereço visto pelo servidor. Acompanhe a volta até a VIP.

## Uma conexão interna com iptables

| Ponto de observação | Origem TCP | Destino TCP |
|---|---|---|
| Pedido de web-1 ao ClusterIP | 10.244.0.10:42000 | 10.96.125.205:80 |
| Após DNAT para web-3 | 10.244.0.10:42000 | 10.244.1.10:8080 |
| Resposta de web-3 | 10.244.1.10:8080 | 10.244.0.10:42000 |
| Resposta vista por web-1 | 10.96.125.205:80 | 10.244.0.10:42000 |

## Como interpretar o diagrama

Os blocos acima dos nodes indicam pontos de processamento no kernel. A seta destaca o trecho em estudo. Os marcadores animados mostram o sentido do fluxo. Cada etapa dura um segundo didático a 1×. A simulação agrupa os pacotes de uma conexão e omite DNS, handshake TCP, retransmissões e latência. Os endereços e portas são exemplos. Nenhuma requisição sai do navegador.

O painel separa objetos da API e plano de controle. A seleção de pods usa o mesmo filtro do terminal do laboratório. O aluno fixa o resultado do balanceamento entre os destinos elegíveis. Nos perfis com proxy, o cliente interno web-1 dá lugar ao proxy. No exemplo MetalLB há apenas um backend remoto. Em **Sem pods prontos**, até um pod que ainda consegue originar tráfego pode estar fora da lista de destinos.

### Hipóteses e referências

- **Service.** O exemplo usa um ClusterIP, uma porta TCP e três pods no namespace default. O kube-proxy programa as regras de [IPs virtuais do Service](https://kubernetes.io/docs/reference/networking/virtual-ips/). A configuração local permite [hairpin](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/). Usamos o IP da ponte como origem mascarada nesse caso.
- **Políticas.** O exemplo pressupõe um plugin que implementa [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/). Isolamos uma direção por vez, sem outra regra permissiva. O caso de acesso ao próprio pod fica sem bloqueio. A posição da verificação em relação ao NAT varia por implementação. A simulação apresenta a escolha do endpoint antes da decisão e não avalia regras por CIDR.
- **Cilium.** Usamos o perfil [socket load balancer](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) com conexão TCP. A primeira linha registra o endereço solicitado pela aplicação. O pacote sai com o destino escolhido pelo programa eBPF. Outras configurações podem usar balanceamento no tc.
- **HTTP.** Uma regra de [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) ou um listener e um HTTPRoute da [Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/) configuram um proxy. Neste exemplo ele encerra TLS e abre outra conexão ao ClusterIP. Implementações que usam diretamente os endereços dos pods têm um percurso diferente.
- **Entrada externa.** No perfil [MetalLB em camada 2](https://metallb.io/concepts/layer2/), o node-1 anuncia a VIP por ARP. O serviço LoadBalancer usa `externalTrafficPolicy: Cluster`. O exemplo combina DNAT com [SNAT no node de entrada](https://kubernetes.io/docs/tutorials/services/source-ip/) e um destino remoto. O tráfego externo dispensa uma política de saída em um pod cliente.

[ADR-013](adr/ADR-013-packet-path.md) · [Modelo](../js/sim/packet.js) · [Tela](../js/sim/packet-ui.js) · [Testes unitários](../tests/unit/packet.test.mjs) · [Testes no navegador](../tests/e2e/packet.spec.mjs)
