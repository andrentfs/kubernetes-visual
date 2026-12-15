# Seu primeiro filtro de Pods

Abra **Escala automática → passo 1**. No terminal, clique em **Aprender jq e JSONPath** ou digite `help jq`. O botão de expandir permite usar toda a tela. **Preencher comando** deixa a linha pronta para você editar. Pressione Enter para executar.

## 1. Descubra a forma dos dados

```sh
k get pods -o json
```

Encontre `"items"` em amarelo. Leia só o começo da lista. Este é um recorte ilustrativo com nomes abreviados.

```json
{
  "items": [
    {"metadata": {"name": "api-a"}, "spec": {"nodeName": "node-1"}},
    {"metadata": {"name": "api-b"}, "spec": {"nodeName": "node-2"}}
  ]
}
```

As chaves delimitam um objeto com campos. Os colchetes delimitam uma lista. Para chegar a `api-a`, abra `items`, escolha o primeiro elemento, entre em `metadata` e leia `name`. Em código, o primeiro índice é zero.

## 2. Experimente um pedaço por vez

Salve uma cópia. Assim todos os filtros deste exercício leem os mesmos dados.

```sh
k get pods -o json > lista.json
jq '.items | length' lista.json
jq '.items[0].metadata' lista.json
jq '.items[0].metadata.name' lista.json
jq -r '.items[].metadata.name' lista.json
```

A primeira consulta conta os Pods. A segunda mostra os campos de identificação do primeiro Pod. A terceira mantém só o nome. Na última, retirar o zero faz o jq visitar todos os Pods. A opção `-r` imprime cada texto sem aspas.

**Faça uma previsão.** Qual nome aparece se você trocar `[0]` por `[1]`? No recorte acima seria `api-b`. Teste no arquivo para descobrir o nome da sua cena.

## 3. Leia a cena atual com duas ferramentas

```sh
k get pods -o json | jq -r '.items[].metadata.name'
k get pods -o jsonpath='{.items[*].metadata.name}'
```

Compare os nomes. O primeiro comando passa o JSON ao jq pelo pipe. O segundo pede ao próprio kubectl que percorra a lista com `[*]`. Os nomes saem na mesma linha, separados por espaços. Para obter um por linha, use `range` e acrescente uma quebra após cada nome.

```sh
k get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'
```

## 4. Escolha quais Pods entram no resultado

```sh
k explain pod.status.phase
k get pods -o json | jq -r '.items[] | select(.status.phase == "Running") | .metadata.name'
k get pods -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}'
```

Dentro das aspas do jq, cada `|` passa o resultado à próxima operação. Leia em voz alta “para cada Pod, mantenha os que estão em Running e mostre o nome”. Em JSONPath, `@` indica o item que está sendo avaliado. Troque Running por Pending. Se a saída ficar vazia, confira com `k get pods`. Talvez nenhum Pod esteja nessa fase.

**Atenção.** Um Pod em Running pode ter contêineres ainda sem prontidão. Confira a coluna READY.

## 5. Pratique sem copiar

Descubra o nó de cada Pod. Primeiro, procure o campo com `k explain pod.spec`. Troque o caminho após `items[]` ou `items[*]`. Confira na coluna NODE de `k get pods -o wide`.

<details>
<summary>Ver a solução</summary>

```sh
k get pods -o json | jq -r '.items[].spec.nodeName'
k get pods -o jsonpath='{.items[*].spec.nodeName}'
```

</details>

**Experimento final.** Execute `k scale deploy/api --replicas=4`. Compare `jq '.items | length' lista.json` com `k get pods -o json | jq '.items | length'`. O arquivo ainda guarda a quantidade anterior. Use **Restaurar cena** para voltar ao início.

O terminal simula um subconjunto das ferramentas. Para aprofundar, consulte o [manual do jq](https://jqlang.org/manual/) e os [exemplos de JSONPath do Kubernetes](https://kubernetes.io/docs/reference/kubectl/jsonpath/).
