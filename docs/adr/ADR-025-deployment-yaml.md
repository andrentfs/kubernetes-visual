# ADR-025 — Laboratórios visuais de YAML

**Implementada · S5 · 13/12/2026** · [Plano de implementação](../IMPLEMENTATION_PLAN.md#fase-2--simulações)

## Contexto

Quem estuda Pods, escala e atualização de aplicações precisa relacionar o estado desejado em YAML com o resultado observado no cluster. O exercício deve funcionar no site estático, em português e inglês e sem acesso a um cluster.

## Decisão

Carregar [o laboratório](../../js/sim/yaml.js) sob demanda em `#sim/yaml`. Destacar um único campo editável por manifesto. O primeiro exercício usa um Deployment chamado `web`. Os demais isolam uma decisão de configuração por vez. A edição livre de YAML exigiria validação estrutural além do escopo de S5.

- Começar com três réplicas. Aceitar inteiros decimais de 0 a 10 sem zeros à esquerda. Esse intervalo é um limite didático.
- Manter o rascunho separado do valor aplicado. Aplicar ou pressionar Enter atualiza o diagrama e as consultas simuladas. Uma entrada inválida recebe foco e uma mensagem de erro, mantendo o estado anterior.
- Copiar o manifesto válido do editor sem aplicá-lo. Se a área de transferência estiver indisponível, selecionar o texto para cópia manual.
- Representar o estado após a reconciliação. A distribuição alternada em dois nodes, os nomes e a disponibilidade imediata são ilustrativos. Com zero réplicas, o Deployment continua consultável e a lista de pods fica vazia.
- Manter o valor aplicado em memória durante a navegação. Reiniciar restaura somente o exercício aberto. A atividade é exploratória e não afeta o desempenho.

## Exercícios

| Endereço | Campo | Experimento |
|---|---|---|
| `#sim/yaml` | `spec.replicas` | Reduzir de três réplicas para zero e voltar a cinco. |
| `#sim/yaml/image` | `image` | Trocar a tag do nginx, reaplicar a mesma tag e comparar as revisões. |
| `#sim/yaml/service` | `selector.app` | Observar três pods prontos e zero destinos. Selecionar `web` e enviar dois pedidos. |
| `#sim/yaml/port` | `targetPort` | Observar três destinos e conexão recusada em 8080. Encaminhar para a porta 80. |
| `#sim/yaml/ingress` | `path` | Fazer `/loja` e `/loja/ofertas` chegarem ao Service mantendo `/api` fora da regra. |
| `#sim/yaml/probe` | `readinessProbe.httpGet.path` | Comparar Running com Ready em um servidor que responde 404 em `/healthz` e 200 em `/`. |
| `#sim/yaml/cpu` | `resources.requests.cpu` | Comparar 750m, 1500m e 500m por pod em dois nodes com 1000m disponíveis cada. |

Cada cenário parte de um ambiente independente. As consultas são projeções simplificadas do estado final. A troca de imagem mostra o resultado após a atualização. CPU e prontidão simulam uma criação nova a cada aplicação, sem pods de revisões anteriores. A capacidade de CPU considera apenas os pedidos desse exercício.

Nos exercícios de rede, o manifesto copiado representa apenas o recurso editado. Os demais recursos são pré-configurados na simulação. O Ingress supõe controlador ativo e backend que aceita os três caminhos. Respostas HTTP, endereços e alternância de destinos ilustram o cenário. O caminho pode ser acompanhado sem animação, inclusive com movimento reduzido.

## Leitura do diagrama

O pod que recebeu o último pedido com sucesso ganha verde intenso, contorno e ✓. Os demais pods prontos permanecem em verde claro. Amarelo indica espera por agendamento, vermelho indica falha ou indisponibilidade e cinza indica trecho fora da rota. O destaque do campo editável no YAML é independente do estado do cluster.

No Ingress, a seção de objetivo avalia separadamente as três URLs. Se `/api` retornar 200, o pod respondeu com sucesso e a regra expôs um caminho indevido. Com `/loja` como prefixo, o 404 de `/api` é esperado e nenhum pod recebe essa requisição.

## Verificação

[Playwright](../../tests/e2e/yaml.spec.mjs) cobre a entrada pela lição e por link direto, retorno, limites, valores inválidos, consultas, cópia manual, troca de idioma e tela estreita.
