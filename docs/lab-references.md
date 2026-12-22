# Provas práticas — referências

Consultado em **22/12/2026**, com o Kubernetes 1.37 como referência.

## Formato dos exames

| Fato usado | Fonte oficial |
|---|---|
| 15 a 20 tarefas práticas, 2 horas, Kubernetes v1.37, aprovação da CKA com 66% | https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks |
| Cada tarefa é resolvida no host indicado | https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad |
| Domínios e pesos | https://github.com/cncf/curriculum |

A documentação de cada tarefa está no campo `docs` de [tasks.js](../data/lab/tasks.js).

## Comparação com o Kubernetes real

`tests/unit/lab-official.json` guarda as respostas de um cluster de verdade: k3s v1.37.4 como control plane e KWOK v0.8.0 com três nodes falsos (`controlplane`, `node-1` e `node-2`, 4 CPUs e 8 GiB cada). O KWOK não roda containers. Logs, métricas e falhas dentro do container são modelados e não fazem parte da comparação.

Para gravar de novo:

1. Suba um cluster v1.37 limpo com esses três nodes.
2. Rode, em ordem, os comandos de `CORPUS` e de `MANIFESTS` ([lab-corpus.mjs](../tests/tools/lab-corpus.mjs)), com um cluster limpo para cada lista.
3. Espere os Deployments ficarem prontos entre os comandos.
4. Passe cada saída por `normalize()` e grave `[comando, saída, código]`.
5. Rode `node --test tests/unit/lab.test.mjs`.

## Nova tarefa

1. Escreva em `data/lab/tasks.js` o enunciado nos dois idiomas, `setup`, `solve` e `checks`.
2. Não use questões de provas reais.
3. Rode `setup` e `solve` num cluster real.
4. Rode os testes. Eles exigem nota zero antes da solução e total depois.

## Código de terceiros

[js-yaml](https://github.com/nodeca/js-yaml) 5.6.1, licença MIT, em `assets/vendor/js-yaml/`.

Textos do [Kubernetes](https://github.com/kubernetes/kubernetes) v1.37.4, licença Apache 2.0 ([cópia](../data/lab/LICENSE-kubernetes)), sem alterações:

- `data/lab/help.js`: a saída de `kubectl COMANDO --help` em inglês, como na prova. São 110 telas, todas iguais às do programa.
- `data/lab/explain.js`: as descrições do `/openapi/v2`. De 430 páginas do `kubectl explain` comparadas, 428 saíram iguais. As exceções são `metadata`, que não lista `managedFields`, e um campo do agendamento em grupo de Jobs.
