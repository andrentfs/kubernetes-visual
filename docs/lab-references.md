# Provas práticas — referências

Consultado em **22/12/2026**, com o Kubernetes 1.37 como referência.

## Formato dos exames

| Fato usado | Fonte oficial |
|---|---|
| 15 a 20 tarefas práticas, 2 horas, Kubernetes v1.37, aprovação com 66% na CKA e na CKAD e 67% na CKS | https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks |
| Cada tarefa é resolvida no host indicado | https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad |
| Domínios e pesos | https://github.com/cncf/curriculum |

A documentação de cada tarefa está no campo `docs` de [tasks.js](../data/lab/tasks.js).

## Exercícios com extensões e relatórios

- [CustomResourceDefinitions](https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/). O aluno lê uma CRD fornecida e salva uma instância de Cache em YAML. A correção confere o tipo, o escopo e os campos pedidos. Não há registro dinâmico de tipos nem validação OpenAPI genérica.
- [HTTPRoute](https://gateway-api.sigs.k8s.io/reference/api-types/httproute/). A sessão da tarefa oferece GatewayClass, Gateway e HTTPRoute. O laboratório simula a aceitação da rota, a resolução de referências e a escolha do Service para requisições GET por host e caminho. Não há controlador real, TLS, execução de filtros, distribuição ponderada de tráfego, ReferenceGrant ou `kubectl explain httproute`.
- [Saídas do Falco](https://falco.org/docs/concepts/outputs/channels/) e [varredura de imagens](https://trivy.dev/docs/latest/target/container_image/). Os dados de entrada são fictícios. Servem para praticar a interpretação e a correção no cluster simulado. O navegador não executa sensores nem consulta bancos de vulnerabilidades.

## Comparação com o Kubernetes real

`tests/unit/lab-official.json` guarda as respostas de um cluster de verdade: k3s v1.37.4 como control plane e KWOK v0.8.0 com três nodes falsos (`controlplane`, `node-1` e `node-2`, 4 CPUs e 8 GiB cada). O KWOK não roda containers. Logs, métricas e falhas dentro do container são modelados e não fazem parte da comparação.

Para gravar de novo:

1. Suba um cluster v1.37 limpo com esses três nodes.
2. Rode, em ordem, os comandos de `CORPUS` e de `MANIFESTS` ([lab-corpus.mjs](../tests/tools/lab-corpus.mjs)), com um cluster limpo para cada lista.
3. Espere os Deployments ficarem prontos entre os comandos.
4. Passe cada saída por `normalize()` e grave `[comando, saída, código]`.
5. Rode `node --test tests/unit/lab.test.mjs`.

## CoreDNS

`tests/unit/lab-corefile-official.json` guarda o que o CoreDNS v1.14.6 responde a 49 Corefiles: o do kubeadm, uma linha a menos por vez, uma palavra errada por vez e alguns formatos raros. Para gravar de novo, monte os arquivos com `corefiles()` ([lab-corpus.mjs](../tests/tools/lab-corpus.mjs)), rode `coredns -conf /etc/coredns/Corefile` com cada um e guarde a linha do erro, ou `null`. O arquivo de teste usa `endpoint` no lugar de `pods insecure`, porque fora de um cluster o plugin `kubernetes` não sobe.

| Assunto | Como foi gravado | Documentação |
|---|---|---|
| Erros e logs do CoreDNS | Binário v1.14.6, inclusive a recarga com arquivo bom e com arquivo ruim | https://coredns.io/manual/toc/ |
| `nslookup` sem resposta | Lido no código do BusyBox 1.36.1, sem executar | https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/ |
| `late-binding` e `share-node` | `setup` e `solve` no k3s com KWOK, corrigidos com os critérios da tarefa. O volume foi criado à mão, porque o KWOK não tem provisionador | https://kubernetes.io/docs/concepts/storage/storage-classes/ |
| `dns-down` | Comandos no k3s com KWOK, menos `logs` e `exec`, que o KWOK não tem | https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/ |

## Node, Helm e Kustomize

`tests/unit/lab-host-official.json` guarda as respostas do Helm v4.3.3, do `kubectl kustomize` v1.37.4 e do `kube-apiserver` v1.37.4. `data/lab/host.js` tem os manifestos e as saídas do kubeadm.

| Assunto | Como foi gravado | Documentação |
|---|---|---|
| kubeadm upgrade | kubeadm v1.36.0 cria o control plane e v1.37.4 o atualiza | https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/ |
| Backup e restauração do etcd | etcdctl e etcdutl v3.7.0 contra o etcd desse control plane | https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/ |
| Erros do API server | Uma opção errada por vez, com o binário v1.37.4 | https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/ |
| Helm | Os mesmos charts do laboratório, empacotados e servidos localmente | https://helm.sh/docs/ |
| apt | Pacotes vazios chamados kubeadm, kubelet e kubectl, numa raiz isolada | https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/ |

Para gravar o Helm e o Kustomize de novo, rode as listas de [host-corpus.mjs](../tests/tools/host-corpus.mjs) nos programas reais, troque o endereço do repositório por `https://charts.lab.example` e passe as respostas por `normalizeHelm()`.

## Nova tarefa

1. Escreva em `data/lab/tasks.js` o enunciado nos dois idiomas, `setup`, `solve` e `checks`.
2. Não use questões de provas reais.
3. Rode `setup` e `solve` num cluster real.
4. Rode `node scripts/gen-lab-index.mjs` para atualizar `data/lab/index.js`.
5. Rode os testes. Eles exigem nota zero antes da solução e total depois.

## Código de terceiros

[js-yaml](https://github.com/nodeca/js-yaml) 5.6.1, licença MIT, em `assets/vendor/js-yaml/`.

Textos do [Kubernetes](https://github.com/kubernetes/kubernetes) v1.37.4, licença Apache 2.0 ([cópia](../data/lab/LICENSE-kubernetes)), sem alterações:

- `data/lab/help.js`: a saída de `kubectl COMANDO --help` em inglês, como na prova. São 110 telas, todas iguais às do programa.
- `data/lab/host.js`: manifestos, saídas e telas `--help` do kubeadm v1.37.4, do [etcd](https://github.com/etcd-io/etcd) v3.7.0 e do [Helm](https://github.com/helm/helm) v4.3.3, também com licença Apache 2.0. O endereço da máquina de gravação virou `192.168.1.10`.
- `data/lab/explain.js`: as descrições do `/openapi/v2`. De 430 páginas do `kubectl explain` comparadas, 428 saíram iguais. As exceções são `metadata`, que não lista `managedFields`, e um campo do agendamento em grupo de Jobs.
