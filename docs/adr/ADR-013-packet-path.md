# ADR-013 — Caminho de uma requisição ao Service

- **Status** Implementada localmente
- **Data** 12/12/2026
- **Escopo** [S4](../IMPLEMENTATION_PLAN.md#fase-2--simulações)
- **Relacionadas** [Relógio](ADR-004-simulation-engine.md) e [terminal](ADR-012-terminal-sessions.md)

## Contexto

A aula representa o Service por um bloco. Seguir uma conexão exige distinguir o objeto da API, as regras instaladas pelos controladores e os endereços que o cliente e o servidor observam. Desenhar uma seta por objeto sugeriria que o tráfego atravessa o API server ou o processo do kube-proxy.

## Decisão

1. Usar um cenário local, com IPs e portas fixos. Reaproveitar `K8STERM.targets` para filtrar os pods do Service por namespace, labels e prontidão. O aluno fixa qual destino elegível foi escolhido nesta conexão para conseguir repetir o percurso.
2. Separar objetos e reconciliação do caminho de dados. O diagrama de tráfego mostra os participantes da comunicação e os pontos de processamento no kernel. O painel identifica quem programou o encaminhamento.
3. Representar cada etapa com origem, destino, portas, endpoint escolhido, resultado e trecho visível. O histórico, o texto e o diagrama leem o mesmo estado do relógio da ADR-004. Cada passo tem duração didática. A resposta inverte as traduções e o proxy HTTP separa as duas conexões.
4. Delimitar os perfis. O exemplo com iptables usa DNAT e aplica SNAT no hairpin e na entrada externa via MetalLB com política Cluster. O exemplo Cilium usa balanceamento no socket. Uma política de entrada ou saída bloqueia antes da entrega. O caso sem destinos termina na seleção.

## Alternativas e consequências

Gerar tráfego de verdade exigiria um cluster e perderia a reprodução offline. Sortear destinos a cada avanço dificultaria comparar os cenários. A escolha explícita é reproduzível, mas não estima a distribuição de tráfego. A [descrição dos perfis](../packet-path.md) documenta hipóteses, diferenças entre implementações e referências.
