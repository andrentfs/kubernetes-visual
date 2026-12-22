# ADR-042 — Lição de JSONPath e objetos reais no terminal

**Aceita em 21/12/2026**

## Contexto

O terminal de todas as lições mostrava o painel "Aprender jq e JSONPath", com um curso de nove etapas (ADR-039). Na lição de RBAC, por exemplo, o curso falava de pods e aparecia no lugar de algo sobre permissões. Havia outros limites:

- só Pods e Deployments tinham JSON. `kubectl get clusterrolebindings -o json`, `nodes` ou `svc` não respondiam;
- o JSONPath era uma versão reduzida. Faltavam fatias, uniões, filtros numéricos, `range` dentro de `range` e as mensagens de erro do kubectl;
- `custom-columns` e `--sort-by` só funcionavam em casos previstos.

## Decisão

### Uma lição só para isso

"JSONPath na prática" fica no módulo 03, depois de Observabilidade, com 13 passos. Ela começa pela leitura do JSON e chega a um desafio que grava a resposta num arquivo.

Em dez passos, o terminal mostra **Monte o comando, peça por peça**. Cada peça acrescenta um trecho ao comando e mostra a saída até ali. Em seguida vem uma tarefa. O terminal confere a **saída**, e não o texto do comando, então qualquer caminho certo vale.

### Nas outras lições, só a consulta

O painel sai das outras lições. `jq`, `jsonpath`, `custom-columns` e `--sort-by` continuam funcionando em todas. `help jsonpath` e `help jq` mostram um exemplo e o link para a lição.

Quando a cena tem um objeto do assunto, o terminal sugere uma pergunta com o comando que a responde: quem tem `cluster-admin` em RBAC, quais nodes têm taint em Scheduling, qual volume cada PVC recebeu em Storage. A pergunta só aparece se a consulta tiver resposta naquele passo. Os textos ficam em `ASK`, em [lessons.js](../../js/term/lessons.js).

Ficam sem pergunta Introdução, CRDs e operators, Ecossistema, Hardening do sistema, Isolamento e Istio, porque a cena não tem um objeto do assunto para consultar.

### O mesmo JSONPath do kubectl

[jsonpath.js](../../js/term/jsonpath.js) é um porte para JavaScript do pacote `k8s.io/client-go/util/jsonpath`, com as mesmas regras e mensagens. Também traz a formatação de `custom-columns` e a ordem de `--sort-by`. O código original é Apache 2.0, e a [licença](../../js/term/jsonpath.LICENSE.txt) acompanha o arquivo.

[objects.js](../../js/term/objects.js) monta, a partir da cena, os objetos que o API server devolveria para 18 tipos de recurso. Os valores são os que `get` e `describe` já mostram. Campos que a simulação não conhece ficam de fora.

## Alternativas

| Opção | Por que não |
|---|---|
| Manter o painel em todas as lições | Repetia o mesmo curso em 34 lugares e disputava espaço com o assunto da aula. |
| Ensinar JSONPath em cada lição | Quem estuda RBAC precisa do comando pronto. A construção cabe melhor num lugar só. |
| Biblioteca de JSONPath do npm | Segue outra especificação. Índices, filtros, `range` e erros são diferentes dos do kubectl. |
| Compilar o pacote oficial para WebAssembly | Acrescentaria megabytes e uma etapa de build ([ADR-002](ADR-002-file-structure.md)). |

## Verificação

- 105 modelos comparados com o pacote oficial, commit `f9ec621`. As saídas estão gravadas em [jsonpath-official.json](../../tests/unit/jsonpath-official.json) e [jsonpath.test.mjs](../../tests/unit/jsonpath.test.mjs) compara a cada execução.
- 12.000 expressões geradas ao acaso, fora do repositório. As 13 diferenças vinham da ordem dos campos de um mapa, que o Go sorteia.
- Os 13 passos, a tarefa e a ausência do painel nas outras lições têm teste de navegador em [terminal.spec.mjs](../../tests/e2e/terminal.spec.mjs).

Fatos sobre provas e documentação, com data de consulta, estão em [jsonpath-references.md](../jsonpath-references.md).

## Limites

- Um recurso que ainda não tem objeto responde com a lista dos tipos que têm.
- O `jq` do terminal continua sendo um subconjunto.
- Na lição de rollout, os objetos seguem o cluster: um Deployment `api` com um ReplicaSet por versão, revisões e as mensagens do `kubectl rollout status`. As lições de blue/green e canary usam dois Deployments, que é como essas estratégias funcionam sem uma ferramenta de entrega.
