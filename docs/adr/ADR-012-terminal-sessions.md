# ADR-012 — Sessões isoladas e evidências no terminal simulado

- **Status:** aceita e implementada em 12/12/2026
- **Escopo:** [T1.1 e T1.2](../IMPLEMENTATION_PLAN.md#ordem-de-execução)
- **Relacionadas:** [ADR-002](ADR-002-file-structure.md), [ADR-004](ADR-004-simulation-engine.md), [ADR-011](ADR-011-guided-incidents.md)

## Contexto

Na aula, o [terminal](../../js/term/engine.js) deriva recursos da cena. Ele também pode criar um recurso de exemplo ao receber um comando da caixa “Na prova”. No laboratório, criar esse recurso durante uma consulta alteraria o problema que o aluno precisa resolver. Os dois usos precisam do mesmo interpretador e de políticas diferentes.

O teste [term-commands.spec.mjs](../../tests/e2e/term-commands.spec.mjs) verifica se os comandos sugeridos funcionam. Para avaliar uma investigação precisamos conferir também **quais recursos e campos o aluno viu**.

### Falhas reproduzidas

Em `d2253f1`, carregar a cena do passo `#trouble-5` e consultar o terminal simulado. Para o último exemplo, substituir `<pod>` pelo nome de um dos pods listados por `k get pods`.

| Consulta | Resultado observado | Resultado exigido para o caso |
|---|---|---|
| `k -n teste describe svc web` | Mostra o Service de `default`. | Informar que o recurso não foi encontrado no namespace solicitado. |
| `k get endpointslices --selector=kubernetes.io/service-name=naoexiste` | Lista os slices de `kubernetes` e de `web`. A variante com `-l` retorna a lista vazia. | As duas formas preservam o valor completo do seletor e retornam a lista vazia. |
| `k exec <pod> -- curl http://web` | Responde `200 OK` enquanto o Service está sem destinos. | A requisição simulada falha antes da correção. Só funciona depois que há um destino apto no caso. |

Os pontos de intervenção são `parseArgs`, a resolução de Service em `dispatch` e `describeSvc`, a seleção de pods em `epsOf` e a resposta padrão de `netTest`. Esses problemas podem ser corrigidos com testes próprios antes de criar o laboratório.

## Decisão

### 1. Uma sessão por tentativa

Extrair do interpretador uma API pública de sessão. Manter a interface existente das lições e reservar `_load`, `_exec` e `_state` para testes. A sessão recebe o idioma, o modo e uma forma de ler o estado atual. Nenhum dado mutável de uma tentativa passa para outra.

| Responsável | Estado e comportamento |
|---|---|
| Aula | Deriva o estado do passo e mantém o comportamento dos comandos de exemplo e das alterações locais já suportadas. |
| Modelo do incidente | Possui os recursos, calcula os destinos e responde ao teste de acesso. Só uma ação de correção prevista no caso altera o modelo. O diagrama e o terminal observam a mesma versão. |
| Sessão do terminal | Interpreta o comando, consulta os recursos e mantém o histórico daquela sessão. No laboratório, não cria recursos de exemplo nem aceita alterações arbitrárias. |
| Interface | Apresenta a saída e os destaques. Ao sair ou reiniciar, descarta a fila e cancela impressões e atualizações pendentes. |
| Investigação | Converte observações em evidências conforme as regras do caso. Decide quando oferecer hipóteses e quando concluir. |

A consulta de um Service com seletor deve considerar seu namespace. No piloto, calcular os destinos prontos uma vez por versão de estado. Usar o mesmo resultado no diagrama, em `describe`, na projeção simplificada de EndpointSlice e no teste de acesso. Preservar falhas de DNS e de política já modeladas. Não generalizar a regra para serviços externos ou sem seletor.

### 2. Registrar apenas o que foi exibido

Manter o texto atual e acrescentar observações estruturadas. Cada observação identifica o recurso, namespace, campo, valor e versão do estado. O trecho abaixo ilustra parte do retorno proposto para `k describe svc web`.

```json
{
  "observations": [
    {"resource":"services","namespace":"default","name":"web","field":"selector","value":{"app":"wbe"},"revision":0},
    {"resource":"services","namespace":"default","name":"web","field":"readyTargets","value":[],"revision":0}
  ]
}
```

Gerar os dados ao produzir as linhas e colunas da saída. Preservar a associação ao aplicar filtros e só entregar as observações depois de exibir o resultado. Uma transformação sem mapeamento confiável pode exibir texto, mas não concede evidência. A avaliação independe do idioma, do alias e da ordem das consultas.

| Saída visível no caso 01 | Evidência aceita |
|---|---|
| `k describe svc web` | Seletor e ausência de destinos. A linha `Labels` é do Service e não prova o rótulo dos pods. |
| `k describe svc web \| grep Selector` | Apenas o seletor. |
| `k get po` | Prontidão visível, ainda sem os rótulos. |
| `k get po --show-labels` | Prontidão e rótulos nos mesmos pods. |
| `k get po --show-labels \| head -1` | Nenhuma observação sobre os pods. Só aparece o cabeçalho. |
| Consulta inexistente ou recurso homônimo de outro namespace | Nenhuma evidência sobre `default/web`. |

A versão muda quando a correção altera o caso. As observações anteriores servem para explicar o diagnóstico. Só uma verificação na versão corrigida pode comprovar recuperação. Se a tentativa for reiniciada durante uma impressão, descartar o resultado antigo mesmo que a nova versão também comece em zero.

## Alternativas e consequências

- **Avaliar o texto com expressões regulares.** Um rótulo de Service pode ser confundido com o de um pod. Também haveria dependência da tradução e do alinhamento das colunas.
- **Duplicar o interpretador.** A segunda implementação teria de acompanhar cada correção de aliases, seletores, namespaces e formatos.
- **Usar um cluster global entre lições.** Uma ação do laboratório poderia mudar a próxima aula. A sessão isolada mantém a abertura direta por link reproduzível.

O custo é manter observações junto aos formatadores. Começar apenas com as consultas usadas pelos dois casos e ampliar conforme a necessidade dos lotes. O estado permanece em memória. Nenhuma consulta é enviada a um cluster ou armazenada como telemetria.

## Verificação

1. Reproduzir as três falhas em testes com dados de `trouble-5`. Incluir dois namespaces com pods de mesmo rótulo e validar seleção, saída e acesso.
2. Comparar observações com a tabela acima em PT e EN. Testar `k` e `kubectl`, filtros equivalentes, ordem das consultas, repetição e fatos removidos por filtros.
3. Intercalar aula e duas sessões. Corrigir apenas uma, trocar idioma, reiniciar durante impressão e confirmar isolamento de histórico, estado, destaques e eventos.
4. Executar os testes atuais das lições, em especial DNS, NetworkPolicy e comandos sugeridos. Garantir que um erro real de consulta permaneça visível no laboratório.

## Implementação do piloto

`K8STERM.createSession(read)` recebe uma função que lê o estado da tentativa. A sessão oferece `execute(line, lang)` e `history()`. No laboratório a saída é síncrona. Ao entrar, `cancelOutput()` interrompe a impressão e a fila da aula. Cada observação inclui `row`, índice da linha na saída filtrada a partir de zero.

A simulação cobre consultas aos pods, Service, EndpointSlice e eventos dos casos, além do teste de acesso a `web`. Ver [testes de sessão](../../tests/unit/incidents.test.mjs) e [regressões do terminal](../../tests/unit/term.test.mjs).

## Descoberta de comandos

O [autocomplete](../../js/term/completion.js) usa os recursos disponíveis e as consultas do caso ativo. O laboratório compartilha esse vocabulário com `help`. Tab completa uma parte, setas percorrem a lista, Enter aceita a opção selecionada e Esc fecha as sugestões. Sem lista aberta, as setas percorrem o histórico. As sugestões não executam consultas nem registram evidências. O terminal simula um subconjunto de comandos, com saídas simplificadas e transições imediatas.

## Extensão de 14/12/2026 · terminal nas aulas interativas

As 34 lições em `LESSON_ORDER` recebem o terminal, inclusive Fundamentos, Operação, Segurança, CKS e Extras. As antigas dez lições mantêm seus ajustes de cena. O [catálogo de prática](../../js/term/practice.js) associa sugestões e saídas de exemplo às demais aulas. Em RBAC, o acesso de Ana acompanha os vínculos do passo. Em autoscaling, a consulta do HPA usa as medições disponíveis na cena.

Os comandos de ferramentas externas usam exemplos locais. Não há shell real, conexão ao cluster ou persistência das alterações simuladas. Trocar de lição limpa a saída e cancela a impressão pendente. O laboratório de incidentes mantém seu próprio estado e ignora o catálogo das aulas.

O teste de navegação verifica a presença do terminal e de sugestões em todos os passos. Os testes de comandos cobrem o passo, as três abas de prova e os atalhos com `k`. Uma nova lição recebe o terminal automaticamente.
