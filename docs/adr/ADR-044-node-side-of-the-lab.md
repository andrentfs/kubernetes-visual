# ADR-044 — O node, o Helm e o Kustomize nas provas práticas

**Aceita em 22/12/2026** · Completa a [ADR-043](ADR-043-practical-lab.md)

## Contexto

A ADR-043 deixou de fora assuntos que o currículo pede: backup do etcd, atualização com kubeadm, componentes do control plane, opções do API server, Helm e Kustomize. O sorteio da CKS usava sempre as mesmas 14 tarefas. O resultado da prova também não aparecia na prontidão, e as páginas das certificações não apontavam para as tarefas.

## Decisão

- **O manifesto manda.** `js/lab/host.js` relê `/etc/kubernetes/manifests` depois de cada comando, como o kubelet. Um manifesto ruim derruba o componente: sem API server ou etcd, o `kubectl` responde `connection refused`; sem scheduler, os Pods ficam sem node. O motivo aparece em `crictl logs`.
- **O etcd guarda o cluster.** Um snapshot é uma cópia dos objetos, e um diretório de dados é um estado. Apontar o etcd para outro diretório troca o que existe no cluster.
- **Cada node tem os seus arquivos** em `/etc/kubernetes`, `/var/lib/kubelet` e `/var/lib/etcd`. As outras pastas são as mesmas em todo lugar, para a pessoa não perder o que gravou em `/opt`.
- **kubeadm com saída gravada.** Só o caminho v1.36.0 → v1.37.4 existe, porque foi o que gravamos. Outra versão avisa que não é simulada.
- **Um repositório de charts que só existe aqui**, `https://charts.lab.example`, com `web` e `cache`. As releases ficam em Secrets, como no Helm.
- **Prontidão e certificações.** Uma tarefa resolvida ou tentada na prova vira um evento da [ADR-014](ADR-014-learning-history.md) com id `task:NOME`. `data/lab/index.js` tem título, lição e competência de cada tarefa, para as páginas não carregarem os enunciados.

### Como sabemos que está certo

Montamos um control plane com o kubeadm v1.36.0 e o atualizamos para v1.37.4, com etcd v3.7.0, sem rede de Pods e sem runtime de containers. Dele vieram os manifestos, os textos de `kubeadm upgrade` e as mensagens de erro do API server.

- 66 comandos do Helm v4.3.3 e 8 pastas de Kustomize têm a mesma resposta no simulador (`tests/unit/lab-host.test.mjs`).
- 13 erros de inicialização do API server aparecem no log com a frase do programa real.
- Política de auditoria, criptografia no etcd e opções de autorização das soluções subiram num API server de verdade. A restauração do etcd também foi feita nele, parando o control plane antes, como a documentação manda. No simulador, trocar só o caminho no manifesto já basta.
- A saída do `apt` foi gravada com pacotes vazios de mesmo nome. As linhas de tamanho ficaram de fora.

## Alternativas

| Opção | Por que não |
|---|---|
| Conferir só o texto do manifesto | A pessoa não veria o cluster cair nem aprenderia a achar a causa |
| Um sistema de arquivos completo por node | Confunde quem grava a resposta num node e procura no outro |
| Charts públicos | Precisam de rede e mudam com o tempo |

## Limites

- Continuam fora: criar um cluster do zero, alta disponibilidade, CRDs, Gateway API, varredura e assinatura de imagens, Falco e criptografia entre Pods.
- Os templates de chart aceitam valores, `if`, `quote`, `default`, `upper` e `lower`. O resto avisa.
- Sem certificado, o `etcdctl snapshot save` real fica parado. O simulado explica isso e termina.
- O perfil do AppArmor é tratado como carregado: o simulador não verifica o node.
