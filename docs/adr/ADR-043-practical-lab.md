# ADR-043 — Provas práticas num cluster simulado

**Aceita em 22/12/2026**

## Contexto

A CKA, a CKAD e a CKS são provas práticas: a pessoa resolve tarefas num terminal. O site tinha simulados de múltipla escolha para a KCNA e a KCSA e 16 incidentes guiados, mas nenhum treino em que o cluster muda com o que a pessoa digita e a resposta é corrigida pelo resultado.

## Decisão

- **Cluster em memória, no navegador.** `js/lab/cluster.js` guarda objetos como o API server e roda os controllers até estabilizar. Não há servidor, conta nem custo.
- **Correção pelo estado.** Cada tarefa tem critérios que leem o cluster. Qualquer caminho certo vale. Critérios que só conferem o que não podia mudar não dão pontos sozinhos.
- **Um cluster por tarefa.** O erro numa tarefa não atrapalha as outras.
- **Prova em inglês**, com 2 horas, sem dicas e sem correção até o fim. O treino tem dica, solução e tradução.
- **Pesos do currículo.** O domínio vale o que diz `data/certs.js`, dividido pelos minutos das tarefas dele.
- **O que não é simulado avisa.** Um comando fora do alcance responde "Este laboratório não simula", em vez de inventar uma saída.

### Conteúdo e regras dos exames

As tarefas são originais, escritas a partir do currículo público. Quem faz a prova aceita um termo de confidencialidade, então **não aceitamos contribuições com questões vistas em prova nem de dumps**. A tela diz que o treino é independente, sem vínculo com a CNCF ou a Linux Foundation.

### Como sabemos que está certo

- 330 comandos foram rodados num Kubernetes v1.37.4 e no simulador. `tests/unit/lab.test.mjs` compara as respostas.
- As soluções das tarefas foram rodadas no mesmo cluster real. As que dependem de logs, métricas ou do kubelet só são conferidas no simulador.
- Os nomes e tipos dos campos vêm do OpenAPI do v1.37.4.

O passo a passo está em [lab-references.md](../lab-references.md).

## Alternativas

| Opção | Por que não |
|---|---|
| Cluster real na nuvem por pessoa | Tem custo e exige servidor e conta |
| Kubernetes em WebAssembly | Download grande e sem suporte oficial no navegador |
| Conferir o texto do comando | Recusa respostas certas por outro caminho |

## Limites

Não há kubeadm, etcd, Helm, Kustomize, CRDs, Gateway API, AppArmor, Falco, varredura de imagens nem opções do API server. A apresentação da prova lista esses assuntos e leva às lições. A nota de corte da CKS não aparece porque ainda não foi confirmada numa página oficial.
